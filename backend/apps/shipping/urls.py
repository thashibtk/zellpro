from django.urls import path
from apps.shipping.views import BookCourierShipmentView, CourierConfigListUpsertView

urlpatterns = [
    path("couriers/", CourierConfigListUpsertView.as_view(), name="courier-configs"),
    path("book/", BookCourierShipmentView.as_view(), name="courier-book"),
]
