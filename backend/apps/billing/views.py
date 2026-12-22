from datetime import timedelta
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.billing.models import MerchantSubscription, SaaSPlan
from apps.billing.services.cashfree import CashfreeSubscriptionClient
from apps.tenants.permissions import HasStoreMembership


def ensure_default_plans():
    """Seed starter/growth/pro SaaS plans if none exist yet."""
    if SaaSPlan.objects.exists():
        return
    SaaSPlan.objects.bulk_create([
        SaaSPlan(
            slug="starter",
            name="Starter",
            monthly_price_inr=499,
            max_products=50,
            custom_domain_enabled=False,
            dtdc_enabled=True,
            whatsapp_enabled=True,
        ),
        SaaSPlan(
            slug="growth",
            name="Growth",
            monthly_price_inr=1499,
            max_products=500,
            custom_domain_enabled=True,
            dtdc_enabled=True,
            whatsapp_enabled=True,
        ),
        SaaSPlan(
            slug="scale",
            name="Scale",
            monthly_price_inr=2999,
            max_products=5000,
            custom_domain_enabled=True,
            dtdc_enabled=True,
            whatsapp_enabled=True,
        ),
    ])


class SaaSPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SaaSPlan
        fields = [
            "id",
            "slug",
            "name",
            "monthly_price_inr",
            "max_products",
            "custom_domain_enabled",
            "dtdc_enabled",
            "whatsapp_enabled",
        ]


class MerchantSubscriptionSerializer(serializers.ModelSerializer):
    plan = SaaSPlanSerializer(read_only=True)
    is_currently_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = MerchantSubscription
        fields = [
            "id",
            "plan",
            "status",
            "is_currently_active",
            "cashfree_subscription_id",
            "cashfree_auth_link",
            "trial_ends_at",
            "current_period_end",
        ]


class PlanListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        ensure_default_plans()
        plans = SaaSPlan.objects.filter(is_active=True)
        return Response(SaaSPlanSerializer(plans, many=True).data)


class CurrentSubscriptionView(APIView):
    permission_classes = [HasStoreMembership]

    def get(self, request):
        ensure_default_plans()
        sub = getattr(request.merchant_store, "subscription", None)
        if not sub:
            starter = SaaSPlan.objects.order_by("monthly_price_inr").first()
            sub = MerchantSubscription.objects.create(
                store=request.merchant_store,
                plan=starter,
                status=MerchantSubscription.STATUS_TRIALING,
                trial_ends_at=timezone.now() + timedelta(days=14),
            )
        return Response(MerchantSubscriptionSerializer(sub).data)


class SubscribeCashfreeView(APIView):
    permission_classes = [HasStoreMembership]

    def post(self, request):
        ensure_default_plans()
        plan_slug = request.data.get("plan_slug")
        return_url = request.data.get("return_url", "http://localhost:3000/admin/settings")
        plan = SaaSPlan.objects.filter(slug=plan_slug, is_active=True).first()
        if not plan:
            return Response({"detail": "Invalid plan_slug."}, status=status.HTTP_400_BAD_REQUEST)

        store = request.merchant_store
        client = CashfreeSubscriptionClient()
        result = client.create_subscription(
            store=store,
            plan=plan,
            customer_email=request.user.email or store.support_email,
            customer_phone=store.support_phone,
            return_url=return_url,
        )

        sub, _ = MerchantSubscription.objects.get_or_create(
            store=store,
            defaults={"plan": plan},
        )
        sub.plan = plan
        sub.cashfree_subscription_id = result["subscription_id"]
        sub.cashfree_auth_link = result["auth_link"]
        if result.get("sandbox_mock"):
            sub.status = MerchantSubscription.STATUS_ACTIVE
            sub.current_period_end = timezone.now() + timedelta(days=30)
        sub.save()

        return Response({
            "subscription": MerchantSubscriptionSerializer(sub).data,
            "cashfree": result,
        })


class CashfreeWebhookView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        client = CashfreeSubscriptionClient()
        signature = request.headers.get("x-webhook-signature", "")
        timestamp = request.headers.get("x-webhook-timestamp", "")

        if client.webhook_secret and not client.verify_webhook_signature(request.body, timestamp, signature):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_401_UNAUTHORIZED)

        data = request.data.get("data", request.data)
        sub_details = data.get("subscription_details", data)
        cf_sub_id = sub_details.get("subscription_id", "")
        cf_status = str(sub_details.get("subscription_status", "")).upper()

        sub = MerchantSubscription.objects.filter(cashfree_subscription_id=cf_sub_id).first()
        if not sub:
            return Response({"received": True, "matched": False})

        status_map = {
            "ACTIVE": MerchantSubscription.STATUS_ACTIVE,
            "ON_HOLD": MerchantSubscription.STATUS_ON_HOLD,
            "CANCELLED": MerchantSubscription.STATUS_CANCELLED,
            "EXPIRED": MerchantSubscription.STATUS_EXPIRED,
            "COMPLETED": MerchantSubscription.STATUS_EXPIRED,
        }
        if cf_status in status_map:
            sub.status = status_map[cf_status]
            if sub.status == MerchantSubscription.STATUS_ACTIVE:
                sub.current_period_end = timezone.now() + timedelta(days=30)
            sub.save()

        return Response({"received": True, "matched": True, "status": sub.status})
