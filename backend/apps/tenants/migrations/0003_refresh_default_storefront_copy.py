"""Replace the old courier-specific default storefront text, but only where the seller never edited it."""
from django.db import migrations

OLD_SUB = "Shop our curated collection with fast DTDC delivery and Cash on Delivery."
NEW_SUB = "Shop our curated collection with fast, tracked delivery across India."
OLD_ITEMS = [
    {"title": "Fast DTDC Shipping", "subtitle": "Live WhatsApp tracking"},
    {"title": "COD Available", "subtitle": "Pay at your doorstep"},
    {"title": "Secure Checkout", "subtitle": "100% authentic products"},
]
NEW_ITEMS = [
    {"title": "Fast Shipping", "subtitle": "Tracked delivery with WhatsApp updates"},
    {"title": "Cash on Delivery", "subtitle": "Pay when your order arrives"},
    {"title": "Secure Checkout", "subtitle": "UPI, cards & netbanking"},
]


def forwards(apps, schema_editor):
    Store = apps.get_model("tenants", "Store")
    for store in Store.objects.all():
        theme = store.theme_config or {}
        changed = False
        for section in theme.get("sections", []) or []:
            props = section.get("props") or {}
            if section.get("type") == "hero_banner" and props.get("subheadline") == OLD_SUB:
                props["subheadline"] = NEW_SUB
                changed = True
            if section.get("type") == "trust_badges" and props.get("items") == OLD_ITEMS:
                props["items"] = [dict(i) for i in NEW_ITEMS]
                changed = True
        if changed:
            store.theme_config = theme
            store.save(update_fields=["theme_config"])


class Migration(migrations.Migration):
    dependencies = [("tenants", "0002_store_cod_max_order_value_store_cod_min_order_value")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
