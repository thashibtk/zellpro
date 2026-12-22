from django.contrib import admin
from apps.billing.models import MerchantSubscription, SaaSPlan

admin.site.register(SaaSPlan)
admin.site.register(MerchantSubscription)
