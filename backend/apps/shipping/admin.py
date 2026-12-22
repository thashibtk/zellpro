from django.contrib import admin
from apps.shipping.models import CourierConfig, Shipment

admin.site.register(CourierConfig)
admin.site.register(Shipment)
