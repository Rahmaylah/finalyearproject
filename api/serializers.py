from rest_framework import serializers
from accounts.models import User
from projects.models import Project, ProjectType, ProjectUser, DuplicateFlag, Comment
from core.models import SystemSettings


class StudentMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'middle_name', 'last_name', 'email', 'role', 'registration_number']


class MentorMiniSerializer(serializers.ModelSerializer):
    students = serializers.SerializerMethodField()

    def get_students(self, obj):
        if obj.role in ['mentor', 'coordinator']:
            students = obj.students.filter(role='student')
            return StudentMiniSerializer(students, many=True).data
        return []

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'middle_name', 'last_name', 'email', 'role', 'students']


class UserSerializer(serializers.ModelSerializer):
    mentor_info = serializers.SerializerMethodField()
    students = serializers.SerializerMethodField()

    def get_mentor_info(self, obj):
        if obj.mentor:
            return MentorMiniSerializer(obj.mentor).data
        return None

    def get_students(self, obj):
        if obj.role in ['mentor', 'coordinator']:
            students = obj.students.filter(role='student')
            return MentorMiniSerializer(students, many=True).data
        return []

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'middle_name', 'last_name', 'email', 'role', 'registration_number', 'mentor', 'mentor_info', 'students', 'is_active', 'date_joined']


class ProjectTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProjectType
        fields = ['id', 'name', 'description']


class ProjectSerializer(serializers.ModelSerializer):
    project_type = serializers.PrimaryKeyRelatedField(queryset=ProjectType.objects.all(), allow_null=True, required=False)
    project_type_name = serializers.CharField(source='project_type.name', read_only=True)

    class Meta:
        model = Project
        fields = ['id', 'title', 'project_type', 'project_type_name', 'main_objective', 'specific_objectives', 'project_description', 'implementation_details', 'year', 'status',
                  'is_flagged_duplicate', 'duplicate_check_score', 'created_at', 'updated_at']
        read_only_fields = ['title_embedding', 'objectives_embedding', 'combined_embedding', 
                           'last_similarity_check']


class ProjectUserSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    project_title = serializers.CharField(source='project.title', read_only=True)
    
    def get_user_name(self, obj):
        return f"{obj.user.first_name} {obj.user.middle_name} {obj.user.last_name}".strip()
    
    class Meta:
        model = ProjectUser
        fields = ['id', 'project', 'project_title', 'user', 'user_name', 'role', 'joined_at']


class DuplicateFlagSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source='project.title', read_only=True)
    similar_project_title = serializers.CharField(source='similar_project.title', read_only=True)
    reviewed_by_name = serializers.SerializerMethodField()
    project_registration_numbers = serializers.SerializerMethodField()
    similar_project_registration_numbers = serializers.SerializerMethodField()
    
    def get_reviewed_by_name(self, obj):
        if obj.reviewed_by:
            return f"{obj.reviewed_by.first_name} {obj.reviewed_by.middle_name} {obj.reviewed_by.last_name}".strip()
        return None

    def _get_registration_numbers(self, project):
        registration_numbers = [
            relation.user.registration_number
            for relation in project.project_users.select_related('user').all()
            if relation.user.registration_number
        ]
        return registration_numbers

    def get_project_registration_numbers(self, obj):
        return self._get_registration_numbers(obj.project)

    def get_similar_project_registration_numbers(self, obj):
        return self._get_registration_numbers(obj.similar_project)
    
    class Meta:
        model = DuplicateFlag
        fields = ['id', 'project', 'project_title', 'similar_project', 'similar_project_title',
                  'project_registration_numbers', 'similar_project_registration_numbers',
                  'similarity_score', 'reviewed', 'reviewed_by', 'reviewed_by_name', 'reviewed_at', 'created_at']


class SystemSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSettings
        fields = [
            'duplicate_search_years_back',
            'duplicate_similarity_threshold',
            'duplicate_auto_flag_threshold',
            'duplicate_algorithm',
            'duplicate_semantic_weight',
            'duplicate_lexical_weight',
            'updated_at',
        ]
        read_only_fields = ['updated_at']

    def validate(self, attrs):
        algorithm = attrs.get('duplicate_algorithm', getattr(self.instance, 'duplicate_algorithm', 'HYBRID'))
        semantic_weight = attrs.get('duplicate_semantic_weight', getattr(self.instance, 'duplicate_semantic_weight', 0.7))
        lexical_weight = attrs.get('duplicate_lexical_weight', getattr(self.instance, 'duplicate_lexical_weight', 0.3))
        similarity_threshold = attrs.get('duplicate_similarity_threshold', getattr(self.instance, 'duplicate_similarity_threshold', 0.6))
        auto_flag_threshold = attrs.get('duplicate_auto_flag_threshold', getattr(self.instance, 'duplicate_auto_flag_threshold', 0.8))
        search_years_back = attrs.get('duplicate_search_years_back', getattr(self.instance, 'duplicate_search_years_back', 3))

        if not 0 <= similarity_threshold <= 1:
            raise serializers.ValidationError({'duplicate_similarity_threshold': 'Must be between 0 and 1.'})
        if not 0 <= auto_flag_threshold <= 1:
            raise serializers.ValidationError({'duplicate_auto_flag_threshold': 'Must be between 0 and 1.'})
        if auto_flag_threshold < similarity_threshold:
            raise serializers.ValidationError({'duplicate_auto_flag_threshold': 'Must be greater than or equal to the review threshold.'})
        if search_years_back < 1:
            raise serializers.ValidationError({'duplicate_search_years_back': 'Must be at least 1 year.'})

        if algorithm == 'HYBRID':
            if abs((semantic_weight + lexical_weight) - 1.0) > 0.001:
                raise serializers.ValidationError('Semantic and lexical weights must sum to 1.0 for HYBRID mode.')
        elif algorithm == 'EMBEDDING':
            attrs['duplicate_semantic_weight'] = 1.0
            attrs['duplicate_lexical_weight'] = 0.0
        elif algorithm == 'TFIDF':
            attrs['duplicate_semantic_weight'] = 0.0
            attrs['duplicate_lexical_weight'] = 1.0

        return attrs


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.CharField(source='author.role', read_only=True)

    def get_author_name(self, obj):
        return f"{obj.author.first_name} {obj.author.middle_name} {obj.author.last_name}".strip()

    class Meta:
        model = Comment
        fields = ['id', 'project', 'author', 'author_name', 'author_role', 'content', 'created_at', 'updated_at']
        read_only_fields = ['author', 'created_at', 'updated_at']
