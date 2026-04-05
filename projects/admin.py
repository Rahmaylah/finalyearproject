from django.contrib import admin
from .models import Project, ProjectUser, DuplicateFlag, ProjectType

@admin.register(ProjectType)
class ProjectTypeAdmin(admin.ModelAdmin):
    list_display = ('name', 'description')
    search_fields = ('name',)


from django.utils.safestring import mark_safe

@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'project_type', 'year', 'status', 'is_flagged_duplicate', 'created_at')
    list_filter = ('status', 'year', 'is_flagged_duplicate', 'created_at', 'project_type')
    search_fields = ('title', 'main_objective', 'specific_objectives', 'project_description')
    readonly_fields = (
        'get_title_embedding',
        'get_objectives_embedding',
        'get_combined_embedding',
        'get_objectives_display'
    )

    fieldsets = (
        ('Basic Information', {
            'fields': ('user', 'title', 'project_type', 'main_objective', 'get_objectives_display', 'specific_objectives', 'project_description', 'implementation_details', 'year', 'status')
        }),
        ('Embeddings (Read-only)', {
            'fields': ('get_title_embedding', 'get_objectives_embedding', 'get_combined_embedding'),
            'classes': ('collapse',),
        }),
        ('Duplicate Detection', {
            'fields': ('last_similarity_check', 'is_flagged_duplicate', 'duplicate_check_score'),
            'classes': ('collapse',),
        }),
    )
    
    def _format_embedding(self, embedding):
        if embedding is None:
            return 'None'
        try:
            length = len(embedding)
        except Exception:
            return str(embedding)

        if length == 0:
            return '[]'

        snippet = embedding[:5]
        return f"{length} dims; first values: {snippet}"

    def get_title_embedding(self, obj):
        return self._format_embedding(obj.title_embedding)
    get_title_embedding.short_description = 'Title Embedding'

    def get_objectives_embedding(self, obj):
        return self._format_embedding(obj.objectives_embedding)
    get_objectives_embedding.short_description = 'Objectives Embedding'

    def get_combined_embedding(self, obj):
        return self._format_embedding(obj.combined_embedding)
    get_combined_embedding.short_description = 'Combined Embedding'

    def get_objectives_display(self, obj):
        """Display specific objectives as numbered list"""
        if isinstance(obj.specific_objectives, list):
            items = ''.join(f"<li>{objective}</li>" for objective in obj.specific_objectives)
            return mark_safe(f"<ol>{items}</ol>")
        return obj.specific_objectives or "None"
    get_objectives_display.short_description = "Specific Objectives (Preview)"

@admin.register(ProjectUser)
class ProjectUserAdmin(admin.ModelAdmin):
    list_display = ('project', 'user', 'role', 'joined_at')
    list_filter = ('role', 'joined_at')
    search_fields = ('project__title', 'user__username', 'user__first_name')

@admin.register(DuplicateFlag)
class DuplicateFlagAdmin(admin.ModelAdmin):
    list_display = ('project', 'similar_project', 'similarity_score', 'reviewed', 'created_at')
    list_filter = ('reviewed', 'created_at')
    search_fields = ('project__title', 'similar_project__title')
    readonly_fields = ('created_at',)
