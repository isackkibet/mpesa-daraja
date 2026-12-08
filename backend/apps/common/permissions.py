from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Object-level permission that only allows the owning developer to access."""

    owner_field = "developer"

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, self.owner_field, None)
        return owner == request.user
