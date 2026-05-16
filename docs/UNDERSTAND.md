# Project Knowledge & Developer Guide (UNDERSTAND.md)

This document serves as a living repository of architectural decisions, Q&A, and technical clarifications to help developers understand the FYPMS codebase.

---

## 🔐 Authentication & Security

### Q: What is the purpose of the Auth Token in the Admin Panel?
**Summary:** 
The project uses **Django REST Framework (DRF) TokenAuthentication**. The Auth Token acts as a stateless credential for the React frontend to communicate with the Django backend.

**Key Roles:**
- **Statelessness**: Avoids reliance on server-side sessions; the token is sent in the `Authorization` header for every API request.
- **Role-Based Access Control (RBAC)**: Backend views (like `system_settings_view`) use the token to identify the user and verify if they have the `coordinator` or `staff` role before allowing sensitive operations.
- **Security**: Ensures that operations like reviewing flagged projects or modifying similarity thresholds are restricted to authorized administrators.
