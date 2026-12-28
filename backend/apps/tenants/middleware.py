from django.conf import settings
from django.db.models import Q
from apps.tenants.models import Store


def resolve_store_from_host_or_slug(host: str = "", slug: str = ""):
    """Resolve a Store from an explicit slug, subdomain, or custom domain."""
    if slug:
        return Store.objects.filter(slug=slug.lower().strip(), is_active=True).first()

    clean_host = (host or "").split(":")[0].lower().strip()
    if not clean_host:
        return None

    # First check custom domain exact match
    store = Store.objects.filter(custom_domain=clean_host, is_active=True).first()
    if store:
        return store
    from apps.tenants.domains import host_variants

    store = Store.objects.filter(custom_domain__in=host_variants(clean_host), is_active=True).first()
    if store:
        return store

    # Check subdomain of ZELLPRO_ROOT_DOMAIN or localhost (e.g. mystore.zellpro.in / mystore.localhost)
    root_domain = getattr(settings, "ZELLPRO_ROOT_DOMAIN", "zellpro.in").lower()
    for suffix in (f".{root_domain}", ".localhost"):
        if clean_host.endswith(suffix):
            candidate_slug = clean_host[: -len(suffix)].split(".")[0]
            if candidate_slug and candidate_slug not in ("www", "app", "api"):
                return Store.objects.filter(Q(slug=candidate_slug), is_active=True).first()
    return None


class TenantMiddleware:
    """Attaches `request.tenant` for storefront & tenant-scoped requests."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        store_slug = request.headers.get("X-Store-Slug", "") or request.GET.get("store_slug", "")
        store_host = request.headers.get("X-Store-Host", "") or request.get_host()
        request.tenant = resolve_store_from_host_or_slug(host=store_host, slug=store_slug)
        return self.get_response(request)
