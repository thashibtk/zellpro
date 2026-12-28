from celery import shared_task
from apps.payments.logic import expire_unpaid_orders


@shared_task
def expire_unpaid_orders_task():
    """Cancel online/UPI orders not paid within 2 hours and put their stock back."""
    return {"expired": expire_unpaid_orders()}
