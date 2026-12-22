from datetime import timedelta
from decimal import Decimal
from io import BytesIO
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from PIL import Image, ImageDraw
from apps.catalog.models import Category, Product, ProductImage, ProductVariant
from apps.notifications.models import NotificationLog, WhatsAppConfig, default_whatsapp_templates
from apps.orders.models import Order, OrderItem
from apps.shipping.models import CourierConfig, Shipment
from apps.tenants.models import Store


def _make_product_card_png(title: str, bg_rgb: tuple[int, int, int], accent_rgb: tuple[int, int, int]) -> ContentFile:
    img = Image.new("RGB", (800, 800), color=bg_rgb)
    draw = ImageDraw.Draw(img)
    # Clean geometric product card graphic
    draw.rounded_rectangle([90, 90, 710, 710], radius=48, fill=(255, 255, 255))
    draw.ellipse([230, 170, 570, 510], fill=accent_rgb)
    draw.rounded_rectangle([270, 550, 530, 585], radius=16, fill=(22, 35, 56))
    draw.rounded_rectangle([320, 605, 480, 628], radius=10, fill=(148, 163, 184))
    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    safe_name = "".join(c if c.isalnum() else "-" for c in title.lower()).strip("-")
    return ContentFile(buf.getvalue(), name=f"{safe_name}.png")


class Command(BaseCommand):
    help = "Populate realistic dummy categories, products, orders, shipments, and logs for a Zellpro store."

    def add_arguments(self, parser):
        parser.add_argument("--slug", required=True, help="Store slug to seed")

    def handle(self, *args, **options):
        slug = options["slug"].strip().lower()
        store = Store.objects.filter(slug=slug).first()
        if not store:
            raise CommandError(f"Store with slug '{slug}' not found.")

        # Fill store pickup/GST metadata if empty
        if not store.pickup_address:
            store.tagline = store.tagline or "Curated Vintage Apparel & Everyday Classics"
            store.pickup_address = "42, 100 Feet Road, Indiranagar"
            store.pickup_city = "Bengaluru"
            store.pickup_state = "Karnataka"
            store.pickup_pincode = "560038"
            store.gstin = store.gstin or "29ABCDE1234F1Z5"
            store.support_phone = store.support_phone or "9876543210"
            store.flat_shipping_fee = Decimal("60.00")
            store.cod_fee = Decimal("40.00")
            store.save()

        # Categories
        cat_specs = [
            ("Streetwear", "streetwear"),
            ("Footwear & Bags", "footwear-bags"),
            ("Vintage Gear", "vintage-gear"),
        ]
        categories = {}
        for name, cslug in cat_specs:
            cat, _ = Category.objects.get_or_create(store=store, slug=cslug, defaults={"name": name})
            categories[cslug] = cat

        # Products
        product_specs = [
            {
                "title": "Retro Washed Denim Jacket",
                "slug": "retro-washed-denim-jacket",
                "category": "streetwear",
                "price": Decimal("2499.00"),
                "compare": Decimal("3299.00"),
                "sku": "RET-JKT-01",
                "stock": 28,
                "weight": 780,
                "gst": Decimal("12.00"),
                "hsn": "6201",
                "desc": "Heavyweight 13oz stone-washed cotton denim jacket with brass rivets and relaxed vintage boxy fit.",
                "bg": (235, 244, 240),
                "accent": (22, 35, 56),
                "variants": [("Size M", "RET-JKT-01-M", Decimal("2499.00"), 12), ("Size L", "RET-JKT-01-L", Decimal("2499.00"), 16)],
            },
            {
                "title": "90s Heavyweight Graphic Tee",
                "slug": "90s-heavyweight-graphic-tee",
                "category": "streetwear",
                "price": Decimal("899.00"),
                "compare": Decimal("1299.00"),
                "sku": "RET-TEE-02",
                "stock": 54,
                "weight": 280,
                "gst": Decimal("5.00"),
                "hsn": "6109",
                "desc": "240 GSM combed cotton oversized tee with crackle-finish vintage chest print.",
                "bg": (244, 242, 236),
                "accent": (4, 206, 120),
                "variants": [("Size S", "RET-TEE-02-S", Decimal("899.00"), 18), ("Size M", "RET-TEE-02-M", Decimal("899.00"), 20), ("Size L", "RET-TEE-02-L", Decimal("899.00"), 16)],
            },
            {
                "title": "Classic Low-Top Canvas Sneakers",
                "slug": "classic-low-top-canvas-sneakers",
                "category": "footwear-bags",
                "price": Decimal("1999.00"),
                "compare": Decimal("2599.00"),
                "sku": "RET-SNK-03",
                "stock": 22,
                "weight": 850,
                "gst": Decimal("12.00"),
                "hsn": "6404",
                "desc": "Vulcanized rubber sole with off-white canvas upper and cushioned memory-foam insole.",
                "bg": (238, 242, 248),
                "accent": (217, 119, 6),
                "variants": [("UK 8", "RET-SNK-03-8", Decimal("1999.00"), 10), ("UK 9", "RET-SNK-03-9", Decimal("1999.00"), 12)],
            },
            {
                "title": "Corduroy Utility Overshirt",
                "slug": "corduroy-utility-overshirt",
                "category": "streetwear",
                "price": Decimal("1699.00"),
                "compare": Decimal("2199.00"),
                "sku": "RET-SHT-04",
                "stock": 19,
                "weight": 520,
                "gst": Decimal("12.00"),
                "hsn": "6205",
                "desc": "Soft 8-wale olive corduroy overshirt with twin utility chest pockets.",
                "bg": (236, 245, 239),
                "accent": (16, 128, 86),
                "variants": [],
            },
            {
                "title": "Crossbody Canvas Messenger Bag",
                "slug": "crossbody-canvas-messenger-bag",
                "category": "footwear-bags",
                "price": Decimal("1299.00"),
                "compare": Decimal("1699.00"),
                "sku": "RET-BAG-05",
                "stock": 35,
                "weight": 460,
                "gst": Decimal("18.00"),
                "hsn": "4202",
                "desc": "Waxed water-resistant canvas sling with antique brass buckles and padded 13-inch sleeve.",
                "bg": (245, 240, 234),
                "accent": (51, 65, 85),
                "variants": [],
            },
            {
                "title": "Chrono Analog Field Watch",
                "slug": "chrono-analog-field-watch",
                "category": "vintage-gear",
                "price": Decimal("2799.00"),
                "compare": Decimal("3499.00"),
                "sku": "RET-WCH-06",
                "stock": 14,
                "weight": 210,
                "gst": Decimal("18.00"),
                "hsn": "9102",
                "desc": "Brushed steel 38mm field case with domed mineral crystal and nylon NATO strap.",
                "bg": (237, 241, 247),
                "accent": (4, 206, 120),
                "variants": [],
            },
        ]

        created_products = []
        for spec in product_specs:
            prod, created = Product.objects.get_or_create(
                store=store,
                slug=spec["slug"],
                defaults={
                    "category": categories[spec["category"]],
                    "title": spec["title"],
                    "description": spec["desc"],
                    "base_price": spec["price"],
                    "compare_at_price": spec["compare"],
                    "sku": spec["sku"],
                    "stock_qty": spec["stock"],
                    "weight_grams": spec["weight"],
                    "gst_rate": spec["gst"],
                    "hsn_code": spec["hsn"],
                    "is_active": True,
                },
            )
            if created:
                for v_title, v_sku, v_price, v_stock in spec["variants"]:
                    ProductVariant.objects.create(
                        product=prod, title=v_title, sku=v_sku, price=v_price, stock_qty=v_stock
                    )
                ProductImage.objects.create(
                    product=prod,
                    image=_make_product_card_png(spec["title"], spec["bg"], spec["accent"]),
                    alt_text=spec["title"],
                )
            created_products.append(prod)

        # Courier configs (Shiprocket default + Delhivery + DTDC)
        for idx, (prov, is_def) in enumerate([("shiprocket", True), ("delhivery", False), ("dtdc", False)]):
            cfg, _ = CourierConfig.objects.get_or_create(store=store, provider=prov)
            cfg.is_enabled = True
            cfg.is_default = is_def
            cfg.auto_book_on_confirm = False
            if not cfg.encrypted_credentials:
                cfg.set_credentials({"demo": f"{prov}-sandbox"})
            cfg.save()

        # WhatsApp config
        wa, _ = WhatsAppConfig.objects.get_or_create(
            store=store,
            defaults={"templates": default_whatsapp_templates()},
        )
        wa.waba_id = wa.waba_id or "1048291038472"
        wa.phone_number_id = wa.phone_number_id or "3928174650192"
        wa.is_enabled = True
        if not wa.encrypted_access_token:
            wa.set_access_token("demo-waba-token")
        wa.save()

        # Seed realistic orders only if store currently has none
        if store.orders.count() == 0:
            now = timezone.now()
            order_specs = [
                {
                    "num": "ZP-RETR-1041",
                    "name": "Ananya Iyer",
                    "phone": "9845011223",
                    "addr": "18 Church Street",
                    "city": "Bengaluru",
                    "state": "Karnataka",
                    "pin": "560001",
                    "pay": "PREPAID",
                    "pay_status": "paid",
                    "status": Order.STATUS_DELIVERED,
                    "days_ago": 5,
                    "items": [(created_products[0], 1), (created_products[1], 1)],
                    "courier": ("shiprocket", "Shiprocket", "SR-9482017A", "delivered"),
                },
                {
                    "num": "ZP-RETR-1042",
                    "name": "Rohan Verma",
                    "phone": "9811223344",
                    "addr": "B-24 Hauz Khas",
                    "city": "New Delhi",
                    "state": "Delhi",
                    "pin": "110016",
                    "pay": "COD",
                    "pay_status": "cod_pending",
                    "status": Order.STATUS_OUT_FOR_DELIVERY,
                    "days_ago": 4,
                    "items": [(created_products[2], 1)],
                    "courier": ("delhivery", "Delhivery", "DLV-7741209", "out_for_delivery"),
                },
                {
                    "num": "ZP-RETR-1043",
                    "name": "Meera Nair",
                    "phone": "9895123456",
                    "addr": "77 Panampilly Nagar",
                    "city": "Kochi",
                    "state": "Kerala",
                    "pin": "682036",
                    "pay": "PREPAID",
                    "pay_status": "paid",
                    "status": Order.STATUS_SHIPPED,
                    "days_ago": 3,
                    "items": [(created_products[5], 1)],
                    "courier": ("dtdc", "DTDC", "DTDC-5519204", "in_transit"),
                },
                {
                    "num": "ZP-RETR-1044",
                    "name": "Vikram Kulkarni",
                    "phone": "9765432109",
                    "addr": "10 Koregaon Park Lane 4",
                    "city": "Pune",
                    "state": "Maharashtra",
                    "pin": "411001",
                    "pay": "COD",
                    "pay_status": "cod_pending",
                    "status": Order.STATUS_SHIPPED,
                    "days_ago": 2,
                    "items": [(created_products[3], 1), (created_products[4], 1)],
                    "courier": ("shiprocket", "Shiprocket", "SR-6620193B", "in_transit"),
                },
                {
                    "num": "ZP-RETR-1045",
                    "name": "Sneha Kapoor",
                    "phone": "9820119988",
                    "addr": "402 Pali Hill, Bandra West",
                    "city": "Mumbai",
                    "state": "Maharashtra",
                    "pin": "400050",
                    "pay": "COD",
                    "pay_status": "cod_pending",
                    "status": Order.STATUS_CONFIRMED,
                    "days_ago": 1,
                    "items": [(created_products[0], 1)],
                    "courier": None,
                },
                {
                    "num": "ZP-RETR-1046",
                    "name": "Arjun Reddy",
                    "phone": "9000112233",
                    "addr": "Road No. 12, Banjara Hills",
                    "city": "Hyderabad",
                    "state": "Telangana",
                    "pin": "500034",
                    "pay": "PREPAID",
                    "pay_status": "paid",
                    "status": Order.STATUS_CONFIRMED,
                    "days_ago": 0,
                    "items": [(created_products[1], 2), (created_products[4], 1)],
                    "courier": None,
                },
                {
                    "num": "ZP-RETR-1047",
                    "name": "Diya Chatterjee",
                    "phone": "9830099887",
                    "addr": "15 Park Street",
                    "city": "Kolkata",
                    "state": "West Bengal",
                    "pin": "700016",
                    "pay": "COD",
                    "pay_status": "cod_pending",
                    "status": Order.STATUS_PENDING,
                    "days_ago": 0,
                    "items": [(created_products[2], 1)],
                    "courier": None,
                },
            ]

            for ospec in order_specs:
                subtotal = sum(p.base_price * q for p, q in ospec["items"])
                tax = sum(((p.base_price * q * p.gst_rate) / Decimal("100")) for p, q in ospec["items"])
                ship_fee = Decimal("60.00")
                cod_fee = Decimal("40.00") if ospec["pay"] == "COD" else Decimal("0.00")
                total = subtotal + tax + ship_fee + cod_fee
                weight = sum(p.weight_grams * q for p, q in ospec["items"])

                order = Order.objects.create(
                    store=store,
                    order_number=ospec["num"],
                    customer_name=ospec["name"],
                    customer_phone=ospec["phone"],
                    shipping_address=ospec["addr"],
                    shipping_city=ospec["city"],
                    shipping_state=ospec["state"],
                    shipping_pincode=ospec["pin"],
                    payment_method=ospec["pay"],
                    payment_status=ospec["pay_status"],
                    status=ospec["status"],
                    subtotal=subtotal,
                    tax_amount=tax,
                    shipping_fee=ship_fee,
                    cod_fee=cod_fee,
                    total_amount=total,
                    total_weight_grams=weight,
                )
                Order.objects.filter(pk=order.pk).update(created_at=now - timedelta(days=ospec["days_ago"]))

                for p, q in ospec["items"]:
                    OrderItem.objects.create(
                        order=order,
                        product=p,
                        title=p.title,
                        sku=p.sku,
                        hsn_code=p.hsn_code,
                        gst_rate=p.gst_rate,
                        unit_price=p.base_price,
                        quantity=q,
                        line_total=p.base_price * q,
                    )

                NotificationLog.objects.create(
                    store=store,
                    order=order,
                    recipient_phone=order.customer_phone,
                    event="order_confirmed",
                    template_name="order_confirmed",
                    status="sent",
                    provider_message_id=f"wamid.demo.{order.id}",
                )

                if ospec["courier"]:
                    prov, cname, awb, s_status = ospec["courier"]
                    Shipment.objects.create(
                        order=order,
                        provider=prov,
                        courier_name=cname,
                        awb_number=awb,
                        status=s_status,
                        tracking_history=[
                            {"timestamp": (now - timedelta(days=ospec["days_ago"])).strftime("%d %b %H:%M"), "status": "Manifested", "location": "Bengaluru Hub"},
                            {"timestamp": now.strftime("%d %b %H:%M"), "status": s_status.replace("_", " ").title(), "location": ospec["city"]},
                        ],
                    )
                    NotificationLog.objects.create(
                        store=store,
                        order=order,
                        recipient_phone=order.customer_phone,
                        event="order_shipped",
                        template_name="order_shipped",
                        status="sent",
                        provider_message_id=f"wamid.ship.{order.id}",
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded '{store.slug}': {store.products.count()} products, {store.orders.count()} orders, "
                f"{store.courier_configs.count()} couriers, {store.notification_logs.count()} WhatsApp logs."
            )
        )
