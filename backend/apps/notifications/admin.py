from django.contrib import admin
from apps.notifications.models import NotificationLog, WhatsAppConfig

admin.site.register(WhatsAppConfig)
admin.site.register(NotificationLog)
