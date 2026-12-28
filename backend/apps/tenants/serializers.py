from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken
from apps.billing.models import MerchantSubscription, SaaSPlan
from apps.billing.views import ensure_default_plans
from apps.tenants.models import Store, StoreMember

User = get_user_model()


class StoreSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    favicon_url = serializers.SerializerMethodField()

    class Meta:
        model = Store
        fields = [
            "id",
            "slug",
            "name",
            "tagline",
            "custom_domain",
            "logo",
            "logo_url",
            "favicon",
            "favicon_url",
            "support_phone",
            "support_email",
            "pickup_address",
            "pickup_city",
            "pickup_state",
            "pickup_pincode",
            "gstin",
            "cod_enabled",
            "cod_fee",
            "flat_shipping_fee",
            "theme_config",
            "is_active",
            "created_at",
        ]
        # custom_domain changes only through the Domains endpoints, which validate it.
        read_only_fields = ["id", "slug", "custom_domain", "created_at"]

    def get_favicon_url(self, obj):
        if not obj.favicon:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.favicon.url) if request else obj.favicon.url

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url


class MerchantSignupSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=6)
    full_name = serializers.CharField(max_length=120)
    store_name = serializers.CharField(max_length=120)
    store_slug = serializers.SlugField(max_length=64, required=False)
    support_phone = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_email(self, value):
        if User.objects.filter(username__iexact=value).exists() or User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def validate(self, attrs):
        raw_slug = attrs.get("store_slug") or slugify(attrs["store_name"])
        if not raw_slug:
            raise serializers.ValidationError({"store_slug": "Could not derive a valid store subdomain slug."})
        if raw_slug in ("www", "app", "api", "admin"):
            raise serializers.ValidationError({"store_slug": "This subdomain slug is reserved."})
        if Store.objects.filter(slug=raw_slug).exists():
            raise serializers.ValidationError({"store_slug": "This store subdomain is already taken."})
        attrs["resolved_slug"] = raw_slug
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        ensure_default_plans()
        starter_plan = SaaSPlan.objects.order_by("monthly_price_inr").first()

        user = User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["full_name"],
        )
        store = Store.objects.create(
            slug=validated_data["resolved_slug"],
            name=validated_data["store_name"],
            support_email=validated_data["email"],
            support_phone=validated_data.get("support_phone", ""),
        )
        StoreMember.objects.create(store=store, user=user, role=StoreMember.ROLE_OWNER)
        MerchantSubscription.objects.create(
            store=store,
            plan=starter_plan,
            status=MerchantSubscription.STATUS_TRIALING,
            trial_ends_at=timezone.now() + timedelta(days=14),
        )
        refresh = RefreshToken.for_user(user)
        return {
            "user": {"id": user.id, "email": user.email, "name": user.first_name},
            "store": store,
            "tokens": {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
        }
