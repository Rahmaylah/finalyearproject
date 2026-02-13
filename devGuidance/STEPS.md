# FYP Management System - Development Steps
### This will be update throughout the project development, so that any new developer will be able to understand how the project was developed from codes, commands to packages and thier configurations.

## Phase 1: Project Setup & Infrastructure

- [x] **1.1** Define database schema with PostgreSQL + pgvector
- [x] **1.2** Document core entities (Students, Mentors, Projects, Appointments)
- [x] **1.3** Create duplicate detection design with hybrid algorithm (TF-IDF + SBERT + Levenshtein)
- [x] **1.4** Define mentor assignment strategy
- [x] **1.5** Create requirements.txt with all dependencies
- [x] **1.6** Fix inconsistencies between schema, README, and documentation
- [x] **1.7** Initialize Django project structure (manage.py, settings, urls, wsgi)

    ```
    django-admin startproject fyp
    ```

- [x] **1.8** Create Django apps in root directory (core, projects, mentors, appointments, admin_dashboard)
    ```
    fyp\
    ├── core/
    ├── projects/
    ├── mentors/
    ├── appointments/
    ├── admin_dashboard/
    ├── fyp/
    └── manage.py

    python manage.py startapp core
    python manage.py startapp projects
    python manage.py startapp mentors
    python manage.py startapp appointments
    python manage.py startapp admin_dashboard
    ```
- [x] **1.9** Set up PostgreSQL database connection and pgvector extension
    ```
    winget install --id PostgreSQL.PostgreSQL.16 -e
    ```
    
- [ ] **1.10** Run initial migrations to create tables and indexes

## Phase 2: Core Models & ORM

- [ ] **2.1** Implement Django models matching schema.sql (Mentor, Student, Project, ProjectStudent)
- [ ] **2.2** Implement Appointment model with validation (no overlaps, time constraints)
- [ ] **2.3** Implement DuplicateFlag model for flagged projects
- [ ] **2.4** Implement MentorAssignment model for tracking assignments
- [ ] **2.5** Implement AdminSettings model for configurable parameters
- [ ] **2.6** Create model managers with custom querysets for complex filters
- [ ] **2.7** Add model validation and constraints (unique, check constraints)
- [ ] **2.8** Create database migrations for all models

## Phase 3: Duplicate Detection Engine

- [ ] **3.1** Set up SBERT embedding generation (sentence-transformers/all-MiniLM-L6-v2)
- [ ] **3.2** Implement text preprocessing (normalization, stopwords, stemming)
- [ ] **3.3** Implement TF-IDF vectorization and similarity scoring
- [ ] **3.4** Implement SBERT embedding storage and retrieval from pgvector
- [ ] **3.5** Implement Levenshtein distance calculation for title matching
- [ ] **3.6** Create hybrid similarity scoring function (combine TF-IDF + SBERT + Levenshtein)
- [ ] **3.7** Implement threshold-based classification (< 0.6 / 0.6-0.8 / ≥ 0.8)
- [ ] **3.8** Add duplicate detection service with full pipeline
- [ ] **3.9** Create background task for batch embedding computation
- [ ] **3.10** Implement full-text search with PostgreSQL GIN indexes

## Phase 4: Mentor Assignment Engine

- [ ] **4.1** Implement topic similarity scoring between projects and mentors
- [ ] **4.2** Implement load balancing logic (check mentor capacity)
- [ ] **4.3** Implement student preference matching
- [ ] **4.4** Create auto-assignment algorithm
- [ ] **4.5** Implement manual override capability with audit logging
- [ ] **4.6** Create mentor assignment service

## Phase 5: Appointment Management

- [ ] **5.1** Implement appointment scheduling logic
- [ ] **5.2** Implement overlap detection and prevention
- [ ] **5.3** Implement appointment status transitions (proposed → confirmed → completed)
- [ ] **5.4** Implement reschedule request handling
- [ ] **5.5** Create appointment notification service
- [ ] **5.6** Implement calendar integration (iCalendar format)
- [ ] **5.7** Implement deadline enforcement (advance notice days)

## Phase 6: REST API Endpoints

- [ ] **6.1** Create project endpoints (POST /api/projects, GET /api/projects/{id})
- [ ] **6.2** Create duplicate checking endpoint (GET /api/projects/{id}/duplicates)
- [ ] **6.3** Create mentor endpoints (GET /api/mentors, GET /api/mentors/{id}/students)
- [ ] **6.4** Create appointment endpoints (POST, GET, PUT for appointments)
- [ ] **6.5** Create admin settings endpoint (GET, PUT /api/admin/settings)
- [ ] **6.6** Create auto-assignment endpoint (POST /api/assignments/auto-assign)
- [ ] **6.7** Implement API authentication (JWT/OAuth)
- [ ] **6.8** Implement role-based authorization (student, mentor, admin)
- [ ] **6.9** Add API documentation (Swagger/OpenAPI)
- [ ] **6.10** Create comprehensive error handling and validation

## Phase 7: Frontend UI

- [ ] **7.1** Create Bootstrap base template with navigation
- [ ] **7.2** Create student dashboard (view projects, check duplicates, appointments)
- [ ] **7.3** Create mentor dashboard (assigned students, appointments, load overview)
- [ ] **7.4** Create admin dashboard (duplicate review, settings, mentor workload)
- [ ] **7.5** Implement duplicate review interface with explainability info
- [ ] **7.6** Implement appointment calendar view (student & mentor)
- [ ] **7.7** Implement appointment request/approval workflow UI
- [ ] **7.8** Create project submission form with real-time duplicate checking

## Phase 8: Authentication & Authorization

- [ ] **8.1** Set up Django authentication (User model extensions)
- [ ] **8.2** Implement role-based access control (RBAC)
- [ ] **8.3** Create login/logout pages
- [ ] **8.4** Implement permission checks on all API endpoints
- [ ] **8.5** Create user registration/signup flow
- [ ] **8.6** Implement password reset functionality

## Phase 9: Testing

- [ ] **9.1** Create unit tests for duplicate detection logic
- [ ] **9.2** Create unit tests for mentor assignment logic
- [ ] **9.3** Create integration tests for API endpoints
- [ ] **9.4** Create database tests with fixtures
- [ ] **9.5** Create performance tests (embedding calculation, similarity search)
- [ ] **9.6** Achieve 80%+ code coverage
- [ ] **9.7** Create test fixtures with sample data

## Phase 10: Admin Features

- [ ] **10.1** Django admin interface customization
- [ ] **10.2** Bulk actions (flag/unflag duplicates, reassign mentors)
- [ ] **10.3** Configurable settings UI (thresholds, algorithms, parameters)
- [ ] **10.4** Analytics dashboard (duplicate stats, mentor workload, appointment metrics)
- [ ] **10.5** Audit logging for all admin actions
- [ ] **10.6** Data export functionality (CSV, JSON)

## Phase 11: Notifications & Background Tasks

- [ ] **11.1** Set up Celery for background job processing
- [ ] **11.2** Create task to compute embeddings for new projects
- [ ] **11.3** Create task for appointment reminders (24h, 1h before)
- [ ] **11.4** Create task to refresh materialized views
- [ ] **11.5** Implement email notifications
- [ ] **11.6** Create in-app notification center

## Phase 12: Deployment & DevOps

- [ ] **12.1** Create Docker configuration (Dockerfile, docker-compose.yml)
- [ ] **12.2** Create environment variable configuration (.env)
- [ ] **12.3** Set up CI/CD pipeline (GitHub Actions, GitLab CI, etc.)
- [ ] **12.4** Create production settings (gunicorn, whitenoise, security)
- [ ] **12.5** Set up database backups and recovery
- [ ] **12.6** Create deployment documentation
- [ ] **12.7** Set up monitoring and logging (error tracking, performance)
- [ ] **12.8** Create production deployment guide

## Phase 13: Documentation & Handover

- [ ] **13.1** Complete API documentation (Swagger/OpenAPI)
- [ ] **13.2** Create user guides (student, mentor, admin)
- [ ] **13.3** Create system architecture documentation
- [ ] **13.4** Create troubleshooting guide
- [ ] **13.5** Create backup and recovery procedures
- [ ] **13.6** Record video tutorials
- [ ] **13.7** Prepare handover documentation

## Summary

**Total Steps:** 130  
**Completed:** 6  
**Remaining:** 124  

### Quick Reference
- Current Phase: 1 (Project Setup & Infrastructure)
- Next Priority: Complete Phase 1 setup, then proceed to Phase 2 (Core Models)
