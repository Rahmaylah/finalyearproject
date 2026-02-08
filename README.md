# UNIVERSITY FINAL YEAR PROJECT MANAGEMENT SYSTEM

**TL;DR:** Automates duplicate-checking and mentor assignment for final-year projects using hybrid similarity detection (embeddings + full-text search) and configurable admin controls.

## Quick Links
- [Quick Start](#quick-start) — Get running in 5 min
- [Key Features](#key-features) — What this system does
- [Architecture](#architecture--tech-stack) — Tech stack
- [API Examples](#api-examples) — Sample requests/responses
- [Admin Guide](#admin-guide) — Configuration & tuning
- [Contributing](#contributing) — Development guidelines
- [Design Docs](#further-reading) — Deep dives (separate files)

## Quick Start

**Prerequisites:** Python 3.8+, PostgreSQL with pgvector, pip/virtualenv

```bash
python -m venv venv
venv\Scripts\activate               # Windows
# source venv/bin/activate          # Linux/macOS

pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver          # http://localhost:8000
```

**Test the API:**
```bash
curl -X POST http://localhost:8000/api/projects \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI-powered Chat Bot",
    "objectives": "Implement NLP-based chatbot using transformer models.",
    "student_name": "John Doe"
  }'
```

**Expected Response:**
```json
{
  "id": 1,
  "title": "AI-powered Chat Bot",
  "objectives": "Implement NLP-based chatbot using transformer models.",
  "status": "proposed",
  "duplicates": [],
  "mentor_assignment": null
}
```

## Key Features

- **Duplicate Detection:** Configurable similarity checks across project titles, objectives, and implementation details.
- **Hybrid Algorithm:** Combines sentence embeddings (semantic), full-text search (lexical), and Levenshtein distance (typos).
- **Configurable Scope:** Search current year or last N years; tune similarity thresholds (0.6–0.8 flags for review, ≥0.8 auto-flags).
- **Automated Mentor Assignment:** Respects student preferences, balances mentor load, and allows manual override.
- **Admin Dashboard:** Manage settings, review flagged duplicates, and track mentor availability.
- **Mentee Notifications & Calendar:** Built-in appointment scheduling with reminder notifications.

## Architecture & Tech Stack

| Component | Technology |
|-----------|-------------|
| **Frontend** | Bootstrap (HTML/CSS/JS) |
| **Backend** | Django + DRF (REST API) |
| **Database** | PostgreSQL + pgvector extension |
| **Embeddings** | Sentence-BERT (SBERT) for semantic similarity |
| **Full-text Search** | PostgreSQL GIN indexes (TF-IDF style) |
| **Vectorization** | TF-IDF + SBERT + Levenshtein (hybrid) |

## Data Model

### Core Entities

| Entity | Key Fields | Notes |
|--------|-----------|-------|
| **Student** | id, name, email, reg_no, course_id, mentor_id, created_at | Foreign key to mentor |
| **Mentor** | id, name, email, created_at | Can be admin; manages multiple students |
| **Project** | id, title, objectives, year, status, created_at, *_embedding (VECTOR), last_similarity_check | Status: proposed, approved, rejected, completed |
| **Project_Student** | id, project_id, student_id, role, joined_at | Links students to group projects; role: lead/member |
| **Appointment** | id, mentor_id, student_id, start_time, end_time, status, notes, created_at | Status: proposed, confirmed, completed, cancelled, reschedule_requested |

### Indexes for Performance

- **Full-text GIN indexes** on `title` and `objectives` for lexical search.
- **IVFFlat vector indexes** on `*_embedding` columns for fast approximate nearest-neighbor search.
- **Partial indexes** on recent/active projects (year >= current_year - 3).
- **Composite indexes** on (course_id, mentor_id), (project_id, role) for common queries.

## Duplicate Detection Design

Goals: detect similar/duplicated project titles, objectives, or implementation descriptions with configurable sensitivity and look-back period.

**Core pipeline (recommended):**

- Preprocessing: normalize case, remove punctuation, stopwords, and perform light stemming.

**Vectorization options (configurable):**

- TF-IDF vectors + cosine similarity (fast, explainable).
- Sentence embeddings (e.g., SBERT) + cosine similarity (better semantic matching).
- Character-level Levenshtein for short titles (catch near-duplicates/typos).

Similarity scoring: combine measures (weighted) to produce a single similarity score.

Thresholding: expose a configurable threshold (e.g., 0.75) to classify duplicates; admin can tune per corpus and year window.

History scope: query projects from current year or last N years depending on admin setting.

### Similarity Score Classification

After computing the final similarity score (combined / weighted from embedding, lexical, and edit-distance signals), the system classifies results as follows:

| Similarity Score | System Action |
|------------------|---------------|
| < 0.6 | Auto-approve (no duplicate action required) |
| 0.6 – 0.8 | Flag for admin review (present matches and explainability info) |
| ≥ 0.8 | Auto-flag as duplicate (prevent submission or require student action) |

These ranges are configurable by the admin; the defaults above provide a balance between minimizing false positives (admins review medium scores) and catching high-confidence duplicates automatically.

### Recommended Pipeline (TF-IDF → SBERT → Decision)

For submissions the system will apply a two-stage pipeline by default:

- TF-IDF similarity (fast lexical filter): quickly retrieve top candidate projects that share lexical overlap or important tokens with the new submission. This stage is very fast and provides explainable token matches for admin review.
- SBERT similarity (semantic confirmation): compute or reuse precomputed SBERT embeddings for the submission and re-rank the TF-IDF candidates by cosine similarity to confirm semantic similarity and catch paraphrases.
- Decision + admin review: combine TF-IDF and SBERT signals (with optional Levenshtein/title guard) to compute the final similarity score and apply the classification rules (auto-approve / flag for review / auto-flag duplicate).

**Flow (visual):**

New project submitted ↓ Full-text search similarity (fast lexical filter) ↓ SBERT similarity (semantic confirmation) ↓ Decision + admin review

**Notes:**

- Full-text search stage reduces the number of expensive embedding comparisons and provides lexical evidence.
- SBERT stage improves recall for rephrased content and reduces false negatives.
- Weighting between full-text search and SBERT is configurable; tune on a labeled validation set.

**Performance & scaling:**

- **Precomputed embeddings**: SBERT vectors stored in database for instant similarity comparison
- **Vector indexes**: IVFFlat indexes enable sub-second nearest neighbor searches across thousands of projects
- **Full-text indexes**: GIN indexes provide fast lexical filtering before semantic analysis
- **Hybrid pipeline**: Combines fast TF-IDF pre-filtering with precise SBERT similarity
- **Batch processing**: Compare against multiple candidates simultaneously, not sequentially
- **ANN optimization**: Approximate nearest neighbor search reduces comparisons from O(n) to O(log n)
- **Materialized views**: Pre-aggregated statistics for dashboard performance
- **Automatic triggers**: Maintain embedding update timestamps
- **Table partitioning**: Ready for horizontal scaling when dataset grows large

### Database Maintenance & Monitoring

**Automated Features:**
- **Embedding update triggers**: Automatically timestamp when vectors are refreshed
- **Materialized view refresh**: `REFRESH MATERIALIZED VIEW mv_duplicate_stats;` (run daily)
- **Index maintenance**: Regular `REINDEX` operations for vector indexes

**Monitoring Queries:**
```sql
-- Check duplicate detection performance
SELECT * FROM mv_duplicate_stats;

-- Monitor index usage
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch 
FROM pg_stat_user_indexes 
WHERE tablename = 'projects';

-- Vector index performance
SELECT * FROM pg_stat_user_indexes 
WHERE indexname LIKE '%embedding%';
```

**Scaling Strategies:**
- **Partition by year**: When projects > 100K, partition table by academic year
- **Archive old data**: Move projects older than 5 years to archive tables
- **Index optimization**: Monitor and adjust IVFFlat index parameters based on query patterns

### Database Query Optimization

**The Problem You Identified:**
Without proper indexing, duplicate detection would require fetching projects one-by-one:
```sql
-- INEFFICIENT: Sequential fetching (O(n) time)
FOR each existing_project IN SELECT * FROM projects LOOP
    similarity = compare(new_project, existing_project)  -- Slow!
END LOOP
```

**The Optimized Solution:**
```sql
-- EFFICIENT: Bulk vector similarity search (O(log n) time)
SELECT id, title, 
       1 - (combined_embedding <=> $new_project_embedding) as similarity_score
FROM projects 
WHERE year >= $check_years_back
ORDER BY combined_embedding <=> $new_project_embedding
LIMIT 50;  -- Top 50 candidates for detailed analysis

-- Plus fast text pre-filtering
SELECT id FROM projects 
WHERE to_tsvector('english', title || ' ' || objectives) @@ plainto_tsquery($search_terms)
LIMIT 100;  -- Quick lexical candidates
```

**Performance Comparison:**
- **Naive approach**: 10,000 projects × 100ms comparison = ~17 minutes
- **Optimized approach**: < 200ms for vector search + < 100ms for text search = ~300ms total

**Explainability:**

- Provide the administrator with the matched fields, similarity score, and top contributing tokens/phrases for each match.

### Potential Issues & Mitigations

While the hybrid duplicate detection pipeline is robust, here are potential challenges and mitigation strategies:

#### **1. Short Text Challenges**
- **Issue**: Very short titles/objectives may produce false positives due to limited context
- **Mitigation**: Apply different <!--  -->similarity thresholds based on text length + require admin review for short texts

#### **2. Domain-Specific Terminology**
- **Issue**: Technical terms in computer science, engineering, etc. might be flagged as similar when they're standard
- **Mitigation**: Maintain domain-specific stopword lists + admin whitelist for common technical terms

#### **3. Multilingual or Mixed Content**
- **Issue**: Projects with code snippets, diagrams, mathematical formulas, or non-English content
- **Mitigation**: Focus detection on natural language descriptions + manual review for complex multimedia content

#### **4. Evolving Language & Trends**
- **Issue**: New terminology, emerging technologies, or trending topics might not be well-represented in training data
- **Mitigation**: Regular model updates with recent academic papers + admin feedback loop for continuous improvement

#### **5. Computational Resource Constraints**
- **Issue**: SBERT embeddings require significant compute for large datasets
- **Mitigation**: Use precomputation + ANN indexing (Faiss/Annoy) + fallback to TF-IDF-only mode when needed

#### **6. False Positives from Common Phrases**
- **Issue**: Generic academic phrases ("literature review", "methodology", "conclusion") trigger matches
- **Mitigation**: Enhanced preprocessing to filter common academic boilerplate + context-aware weighting

#### **7. Student Gaming Attempts**
- **Issue**: Deliberate attempts to circumvent detection through minimal rephrasing or synonym substitution
- **Mitigation**: Multi-signal approach (lexical + semantic + character-level) + admin review of suspicious patterns

#### **8. Performance Degradation Over Time**
- **Issue**: As dataset grows, similarity checks become slower
- **Mitigation**: Implement ANN indexing, database partitioning by year, and caching strategies

#### **Implementation Recommendations:**
- **Start Conservative**: Set higher thresholds initially, adjust based on false positive rates
- **A/B Testing**: Run parallel pipelines with different algorithms to compare effectiveness
- **Regular Audits**: Monthly review of flagged projects to identify systemic issues
- **User Training**: Educate students about academic integrity and plagiarism policies

## Algorithm Choice & Rationale

What algorithm will you use and why?

Primary: Sentence embeddings (SBERT / sentence-transformers) for semantic similarity — chosen because embeddings capture meaning and paraphrase relationships, not just surface word overlap. SBERT gives high-quality sentence/passage vectors with efficient cosine similarity.

Secondary (hybrid): PostgreSQL full-text search + cosine for fast lexical checks and explainability; Levenshtein for short-title typo/near-match detection. A hybrid approach balances speed, explainability, and semantic accuracy.

How will you use the algorithm?

How will you use the algorithm?

- Preprocess text (normalize, strip punctuation, basic token filtering)
- Compute and store SBERT embeddings for title, objectives, and combined text at create/update
- Use PostgreSQL full-text search indexes for fast lexical filtering
- Use PostgreSQL vector similarity search for embedding comparison
- Combine lexical (full-text search) and semantic (SBERT) scores with configurable weights
- Apply Levenshtein distance for title similarity checking
- Use ANN indexing for scalable nearest neighbor search

What will be your minimum storage?

Storage per project (approximate):

- Title embedding (SBERT 768-dim float32): 768 * 4 bytes ≈ 3,072 bytes (~3 KB)
- Objectives embedding (SBERT 768-dim float32): 768 * 4 bytes ≈ 3,072 bytes (~3 KB)
- Combined embedding (SBERT 768-dim float32): 768 * 4 bytes ≈ 3,072 bytes (~3 KB)
- Project metadata (title/objectives text, status, indices, timestamps): ~2 KB
- Total ≈ 11 KB per project

Examples:

- 10,000 projects → ~115 MB for embeddings + metadata
- 100,000 projects → ~1.15 GB
- Vector indexes add 20-50% overhead; quantization (Faiss PQ/OPQ) can reduce to ~2-3 KB per vector

What is the significance of your project?

- Saves faculty time: automates repetitive duplicate checks during final-year evaluations.
- Improves fairness and originality: ensures students work on distinct, meaningful projects and reduces accidental reuse.
- Administrative efficiency: configurable historical scope, audit trails, and automated mentor assignment reduces manual workload.
- Research/analytics: collected data enables trends analysis (popular topics, mentor loads, common rephrasings) and supports continuous improvement.

How will the chosen algorithm detect similarity beyond word overlap (rephrasing)?

Sentence embeddings map semantically similar sentences/paragraphs to nearby vectors even when wording changes; SBERT is trained to bring paraphrases closer in vector space, so rephrased objectives or summaries produce high cosine similarity despite low token overlap.

The hybrid pipeline reinforces this: TF-IDF catches exact or partial lexical matches, Levenshtein detects near-typos, and the embedding similarity captures semantic equivalence. Combining these signals with configurable weights reduces false negatives for paraphrases and false positives for coincidental word overlap.

### Hybrid as the Default and When a Single Algorithm Is Used

Default choice: hybrid pipeline (ANN over SBERT embeddings + TF-IDF/BM25 + title-level Levenshtein) because it balances semantic recall, lexical explainability, typo-robustness, and scalability. The hybrid design provides high recall for paraphrases (embeddings), transparent lexical evidence for admin review (TF-IDF/BM25), and short-text guards (Levenshtein) for titles.

When only embeddings (SBERT) are used: choose this when semantic matching is the priority and you have resources to host embeddings and an ANN index, and when privacy requirements allow storing embeddings. Use embeddings-only retrieval for broad semantic search where explainability is less critical.

When only TF-IDF/BM25 is used: choose this lightweight option when constrained by compute, memory, or strict privacy (no embeddings/external APIs), or when the corpus is small and phrasing differences are minimal. TF-IDF/BM25 is fast, explainable, and easy to host.

When only Levenshtein/n-gram is used: apply this narrowly for very short fields (project title) to catch typos and small edits; it is not sufficient alone for semantic paraphrase detection.

In practice we start with the hybrid default and provide admin-configurable fallbacks so operators can run TF-IDF-only or embeddings-only modes when operational constraints demand it.

## Mentor Assignment Design

**Auto-assignment strategy (recommended):**

- Compute topic similarity between project and mentor expertise tags or mentor-profile embeddings.
- Filter mentors by availability (current load < max_load).
- Respect student preference list when present — try to match preferences first.
- Apply load-balancing by selecting the mentor with highest similarity and lowest load.
- Allow manual override in admin UI; record overrides in MentorAssignment.type = 'manual'.

## APIs and Endpoints (suggested)

These are suggested REST endpoints for a backend service. Adjust to your chosen framework.

- `POST /api/projects` — create a project (store project + compute & store embeddings).
- `GET /api/projects/{id}/duplicates?years_back=3&threshold=0.75` — returns potential duplicates with scores.
- `POST /api/projects/check-duplicates` — realtime check for an input title/objectives.
- `POST /api/assignments/auto-assign` — auto-assign mentors for unassigned projects.
- `GET /api/mentors/{id}/students` — returns students assigned to that mentor.
- `GET /api/admin/settings` and `PUT /api/admin/settings` — admin settings (years_back, thresholds).

**Authentication & Authorization:**

- Protect admin APIs with role-based auth (JWT/OAuth). Student endpoints limited to their own data.

## Configuration

Key configurable parameters:

- `DUPLICATE_SEARCH_YEARS_BACK` (int)
- `DUPLICATE_SIMILARITY_THRESHOLD` (float 0..1)
- `DUPLICATE_ALGORITHM` (enum: TFIDF|EMBEDDING|HYBRID)
- `MENTOR_MAX_LOAD_DEFAULT` (int)
- DB connection string and auth secrets

Store these in environment variables or a secure settings file; never commit secrets to source control.

## Developer Setup & Run

**Prerequisites:**

- Python 3.8+
- PostgreSQL with pgvector extension
- pip and virtualenv

**Common commands:**

```bash
# from project root
python -m venv vee
vee\Scripts\activate  # Windows
# source vee/bin/activate  # Linux/Mac

pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

**Local dev tips:**

- Use a small seed dataset to test duplicate detection logic.
- Add environment variables for database connection and API keys.

## Testing

- Unit tests: test preprocessing, vectorization, similarity scoring, and mentor-assignment logic.
- Integration tests: end-to-end flow from project creation → duplicate detection → mentor assignment.
- Performance tests: measure duplicate check latency with realistic dataset sizes; consider ANN indexing for large datasets.

## Extensibility & Contribution

**Adding a new duplicate detection algorithm:**

- Implement a module with compute_embedding(text) and similarity(a,b) interfaces.
- Update the config switch and migration to compute embeddings for existing records.

**Adding frontend features:** keep API contract stable; document new endpoints and update the Bootstrap templates.

Coding style: follow Python/Django style and lint rules. Run black and flake8 before commits.

## Testing

- Unit tests: test preprocessing, vectorization, similarity scoring, and mentor-assignment logic.
- Integration tests: end-to-end flow from project creation → duplicate detection → mentor assignment.
- Performance tests: measure duplicate check latency with realistic dataset sizes; consider ANN indexing for large datasets.

## Extensibility & Contribution

**Adding a new duplicate detection algorithm:**

- Implement a module with compute_embedding(text) and similarity(a,b) interfaces.
- Update the config switch and migration to compute embeddings for existing records.

**Extending the frontend:** keep API contract stable; document new endpoints and update the Bootstrap templates.

Coding style: follow Python/Django style and lint rules. Run black and flake8 before commits.

## Admin Notes

- Admins can tune how many years back to search for duplicates; increasing the window reduces false negatives but may increase false positives.
- Provide a review workflow where flagged duplicates are presented to faculty with an option to mark false positives.

## Notifications & Mentor Calendar

**Mentor Availability & Notifications:** Mentors publish available meeting time slots. Supervisees are notified of published slots and are expected to attend at the scheduled time. Students may request a reschedule which requires mentor approval; student-initiated cancellations must be approved by the mentor or follow a configured cancellation policy.

**Mentor Availability Calendar:** Mentors maintain a calendar of available time slots. The calendar is visible to their supervisees to view scheduled meetings and availability.

**Appointment Deadlines:** Admins can configure deadlines for mentor-student appointments (e.g., meetings must be scheduled X days before a review). The system surfaces upcoming deadlines in mentor and student dashboards.

**Appointment History:** Maintain a history of appointment records and statuses (proposed, confirmed, completed, cancelled, reschedule_requested) per mentor and per student for auditing and tracking.

**Notification channels:** in-app push notifications are primary; optionally add email notifications for critical events.

**Implementation notes:**

- Model additions: Appointment entity with fields: id, mentor_id, student_id, start_time, end_time, status (enum: proposed|confirmed|completed|cancelled|reschedule_requested), created_at, updated_at, notes, reschedule_requested_by (nullable), cancelled_by (nullable), cancel_reason (nullable).
- Calendar backend: use iCalendar or a simple time-slot model; expose endpoints for CRUD, availability queries, and listing confirmed appointments.
- Workflow & validation: mentors publish available slots; when a mentor publishes a slot the system notifies supervisees. Students can confirm attendance or request rescheduling; reschedule requests require mentor approval. Student cancellations are subject to mentor/admin approval per policy.
- Conflicts & validation: prevent overlapping confirmed appointments for the same mentor; enforce max_load constraints where applicable.
- Background jobs: scheduled reminder notifications, automatic enforcement of appointment deadlines, and periodic cleanup/archival jobs.
- UI: calendar view (week/month), notification bell, confirm/reschedule UX for students, mentor approval screens, and an appointment history list.

## Contact / Maintainer

Mentor: Miss Joyce Ringo

If you join development, open a PR with a description of the change, tests, and any migration scripts.

This README provides a technical overview to help future developers understand, run, extend, and maintain the Final Year Project Management System. For implementation-specific questions, consult code comments and open issues in the repository.