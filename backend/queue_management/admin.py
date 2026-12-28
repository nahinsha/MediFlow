from django.contrib import admin
from .models import QueueEntry

@admin.register(QueueEntry)
class QueueEntryAdmin(admin.ModelAdmin):
    list_display = ("id", "appointment", "doctor_branch", "queue_date", "serial_number", "status")
    list_filter = ("status", "queue_date")
