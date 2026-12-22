from django.contrib import admin
from apps.tenants.models import Store, StoreMember

admin.site.register(Store)
admin.site.register(StoreMember)
