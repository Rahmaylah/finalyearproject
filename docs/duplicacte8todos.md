# Phase 2 Duplicate Detection - Implementation Todos

## Progress: 5/8 Completed ✅

### Component 1: Embedding Infrastructure ✅
- [x] Create EmbeddingService class with text preprocessing, embedding generation, cosine similarity, and batch operations
  - Uses Sentence-BERT (`all-mpnet-base-v2`) for 768-dimensional embeddings
  - Implemented in `projects/utils.py`
- [x] Create comprehensive unit tests for EmbeddingService with mocking
  - Test files: `projects/tests/test_utils.py` and `projects/tests/test_utils_simple.py`

### Component 2: Similarity Algorithms 
- [x] Implement hybrid semantic+lexical similarity scoring with configurable weights
  - Implemented in `projects/similarity.py`
  - 70% semantic + 30% lexical weighting
- [ ] Add vector similarity search using pgvector extension
  - Vector search method exists in `SimilarityScorer.find_similar_projects()`
  - Needs integration with API
- [ ] Create duplicate detection API with filtering and pagination

### Component 3: Django Integration ✅
- [x] Implement automatic embedding generation on project creation/update via Django signals
  - Signal handler in `projects/models.py` generates embeddings automatically
  - Embeddings stored in database when project is saved
  - Verified working - embeddings stored successfully

### Component 4: Management & Admin ✅
- [x] Create batch embedding generation for existing projects
  - Management command: `python manage.py generate_embeddings`
  - Supports: `--all` flag for regeneration, `--project-id` for specific project
  - Implemented in `projects/management/commands/generate_embeddings.py`
- [ ] Add duplicate detection controls to Django admin
  - Need to update `projects/admin.py`

## Remaining Tasks (3/8)

### Component 5: API Implementation
- [ ] Implement `ProjectViewSet.duplicate_check()` action to find duplicates
- [ ] Wire similarity scoring into API response
- [ ] Add auto-flagging logic on project creation

### Component 6: Frontend Integration  
- [ ] Add duplicate flag review UI to CoordinatorDashboard
- [ ] Display similar projects with scores

### Component 7: Testing & Validation
- [ ] Test duplicate detection end-to-end
- [ ] Add integration tests
