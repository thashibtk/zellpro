from django.contrib import admin
from apps.catalog.models import Category, Product, ProductImage, ProductVariant

admin.site.register(Category)
admin.site.register(Product)
admin.site.register(ProductVariant)
admin.site.register(ProductImage)
