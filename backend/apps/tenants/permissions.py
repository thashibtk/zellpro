from rest_framework.permissions import BasePermission
from apps.tenants.models import StoreMember


def get_user_primary_store(user):
    """Return the authenticated user's primary Store (or None)."""
    if not user or not user.is_authenticated:
        return None
    membership = (
        StoreMember.objects.select_related("store")
        .filter(user=user, store__is_active=True)
        .order_by("created_at")
        .first()
    )
    return membership.store if membership else None


class HasStoreMembership(BasePermission):
    message = "You do not belong to an active Zellpro store."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        store = get_user_primary_store(request.user)
        if not store:
            return False
        request.merchant_store = store
        return True


class HasActiveSubscription(BasePermission):
    message = "Your Zellpro subscription is inactive or expired. Please renew via Cashfree."

    def has_permission(self, request, view):
        store = getattr(request, "merchant_store", None) or get_user_primary_store(request.user)
        if not store:
            return False
        sub = getattr(store, "subscription", None)
        if not sub or not sub.is_currently_active:
            return False
        request.merchant_store = store
        return True
