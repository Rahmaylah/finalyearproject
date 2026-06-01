import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../services/axiosConfig';
import { AuthContext } from '../context/AuthContext';
import '../styles/Dashboard.css';
import nitLogo from '../assets/nit.png';

const STATUS_OPTIONS = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'completed', label: 'Completed' },
];

function CoordinatorDashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    email: '',
    username: '',
    role: ''
  });
  const [profileDraft, setProfileDraft] = useState({ middle_name: '', email: '' });
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');

  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [userDraft, setUserDraft] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    email: '',
    registration_number: '',
    mentor: null
  });
  const [userPassword, setUserPassword] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [userSaving, setUserSaving] = useState(false);
  const [userPasswordSaving, setUserPasswordSaving] = useState(false);
  const [userMessage, setUserMessage] = useState('');

  const [users, setUsers] = useState([]);
  const [mentees, setMentees] = useState([]);
  const [mentorProjects, setMentorProjects] = useState([]);
  const [projectUsers, setProjectUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedUsers, setExpandedUsers] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState(false);
  const [expandedDuplicates, setExpandedDuplicates] = useState(false);
  const [expandedMentees, setExpandedMentees] = useState(false);
  const [expandedMentorProjects, setExpandedMentorProjects] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [showProjectDetailsModal, setShowProjectDetailsModal] = useState(false);
  const [similarProjects, setSimilarProjects] = useState([]);
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectMessage, setProjectMessage] = useState('');
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    duplicate_search_years_back: 3,
    duplicate_similarity_threshold: 0.6,
    duplicate_auto_flag_threshold: 0.8,
    duplicate_algorithm: 'HYBRID',
    duplicate_semantic_weight: 0.7,
    duplicate_lexical_weight: 0.3
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState('');

  useEffect(() => {
    if (!user) return;

    setProfile({
      first_name: user.first_name || '',
      middle_name: user.middle_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
      username: user.username || '',
      role: user.role || ''
    });
    setProfileDraft({
      middle_name: user.middle_name || '',
      email: user.email || ''
    });
  }, [user]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch all users
        const usersResponse = await axios.get('/api/users/');
        const usersData = usersResponse.data.results;
        setUsers(usersData);

        // Fetch all projects
        const projectsResponse = await axios.get('/api/projects/');
        const projectsData = projectsResponse.data.results;
        setProjects(projectsData);

        // Fetch duplicate flags
        const duplicatesResponse = await axios.get('/api/duplicate-flags/');
        const duplicatesData = duplicatesResponse.data.results || [];
        setDuplicates(duplicatesData);

        // Fetch project users
        const projectUsersResponse = await axios.get('/api/project-users/');
        const projectUsersData = projectUsersResponse.data.results || [];
        setProjectUsers(projectUsersData);

        // Calculate mentees and mentor projects based on current coordinator
        const userMentees = usersData.filter(u => u.role === 'student' && (u.mentor === user.id || (u.mentor_info && u.mentor_info.id === user.id)));
        setMentees(userMentees);

        const menteeIds = userMentees.map((student) => student.id);
        const relatedProjectIds = projectUsersData
          .filter((relation) => menteeIds.includes(relation.user))
          .map((relation) => relation.project);
        const filteredProjectIds = [...new Set(relatedProjectIds)];
        const userMentorProjects = projectsData.filter((project) => filteredProjectIds.includes(project.id));
        setMentorProjects(userMentorProjects);

        const settingsResponse = await axios.get('/api/settings/');
        setSettingsDraft({
          duplicate_search_years_back: settingsResponse.data.duplicate_search_years_back,
          duplicate_similarity_threshold: settingsResponse.data.duplicate_similarity_threshold,
          duplicate_auto_flag_threshold: settingsResponse.data.duplicate_auto_flag_threshold,
          duplicate_algorithm: settingsResponse.data.duplicate_algorithm,
          duplicate_semantic_weight: settingsResponse.data.duplicate_semantic_weight,
          duplicate_lexical_weight: settingsResponse.data.duplicate_lexical_weight
        });

        // Calculate stats
        const totalUsers = usersResponse.data.count;
        const totalProjects = projectsResponse.data.count;
        const approvedProjects = projectsData.filter(p => p.status === 'approved').length;
        const flaggedDuplicates = duplicatesResponse.data.count;
        const mentors = usersData.filter(u => u.role === 'mentor').length;
        const students = usersData.filter(u => u.role === 'student').length;

        setStats({
          totalUsers,
          totalProjects,
          approvedProjects,
          flaggedDuplicates,
          mentors,
          students
        });

      } catch (error) {
        console.error('Error fetching coordinator dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleProfileDraftChange = (event) => {
    const { name, value } = event.target;
    setProfileDraft((prev) => ({ ...prev, [name]: value }));
  };

  const handleSettingsChange = (event) => {
    const { name, value } = event.target;
    const numericFields = new Set([
      'duplicate_search_years_back',
      'duplicate_similarity_threshold',
      'duplicate_auto_flag_threshold',
      'duplicate_semantic_weight',
      'duplicate_lexical_weight'
    ]);

    setSettingsDraft((prev) => ({
      ...prev,
      [name]: numericFields.has(name) ? Number(value) : value
    }));
  };

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    setSettingsMessage('');
    try {
      const response = await axios.put('/api/settings/', settingsDraft);
      setSettingsDraft({
        duplicate_search_years_back: response.data.duplicate_search_years_back,
        duplicate_similarity_threshold: response.data.duplicate_similarity_threshold,
        duplicate_auto_flag_threshold: response.data.duplicate_auto_flag_threshold,
        duplicate_algorithm: response.data.duplicate_algorithm,
        duplicate_semantic_weight: response.data.duplicate_semantic_weight,
        duplicate_lexical_weight: response.data.duplicate_lexical_weight
      });
      setSettingsMessage('Settings saved successfully.');
    } catch (error) {
      console.error('Error saving settings:', error);
      if (error.response?.data) {
        setSettingsMessage(JSON.stringify(error.response.data));
      } else {
        setSettingsMessage('Unable to save settings. Please try again.');
      }
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user || !user.id) return;
    setProfileSaving(true);
    setProfileMessage('');

    try {
      const response = await axios.patch(`/api/users/${user.id}/`, profileDraft);
      setProfile((prev) => ({ ...prev, ...response.data }));
      setProfileDraft({
        middle_name: response.data.middle_name || '',
        email: response.data.email || ''
      });
      setEditingProfile(false);
      setProfileMessage('Profile updated successfully.');
      localStorage.setItem('user', JSON.stringify({ ...user, ...response.data }));
    } catch (error) {
      console.error('Error saving profile:', error);
      setProfileMessage('Unable to update profile. Please try again.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSavePassword = async () => {
    if (!user || !user.id) return;
    setPasswordSaving(true);
    setPasswordMessage('');

    if (passwordData.new_password !== passwordData.confirm_password) {
      setPasswordMessage('New passwords do not match.');
      setPasswordSaving(false);
      return;
    }

    try {
      await axios.post(`/api/users/${user.id}/set_password/`, {
        current_password: passwordData.current_password,
        new_password: passwordData.new_password
      });
      setPasswordMessage('Password changed successfully.');
      setPasswordData({
        current_password: '',
        new_password: '',
        confirm_password: ''
      });
      setShowChangePassword(false);
    } catch (error) {
      console.error('Error changing password:', error);
      setPasswordMessage('Unable to change password. Please check your current password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const openUserModal = (userItem) => {
    setSelectedUser(userItem);
    setShowUserModal(true);
    setUserDraft({
      first_name: userItem.first_name || '',
      middle_name: userItem.middle_name || '',
      last_name: userItem.last_name || '',
      email: userItem.email || '',
      registration_number: userItem.registration_number || '',
      mentor: userItem.mentor || userItem.mentor_info?.id || null
    });
    setUserPassword({ current_password: '', new_password: '', confirm_password: '' });
    setUserMessage('');
  };

  const closeUserModal = () => {
    setSelectedUser(null);
    setShowUserModal(false);
    setUserMessage('');
  };

  const handleUserDraftChange = (event) => {
    const { name, value } = event.target;
    setUserDraft((prev) => ({ ...prev, [name]: value }));
  };

  const handleUserPasswordChange = (event) => {
    const { name, value } = event.target;
    setUserPassword((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveUser = async () => {
    if (!selectedUser) return;
    
    // If password fields are provided, validate them
    if (userPassword.new_password || userPassword.confirm_password) {
      if (!userPassword.new_password || !userPassword.confirm_password) {
        setUserMessage('Please fill in both password fields or leave them empty.');
        return;
      }
      if (userPassword.new_password !== userPassword.confirm_password) {
        setUserMessage('New passwords do not match.');
        return;
      }
    }
    
    setUserSaving(true);
    setUserMessage('');
    try {
      const payload = {
        first_name: userDraft.first_name,
        middle_name: userDraft.middle_name,
        last_name: userDraft.last_name,
        email: userDraft.email,
      };
      if (selectedUser.role === 'student') {
        payload.registration_number = userDraft.registration_number;
        payload.mentor = userDraft.mentor || null;
      }

      // First, update user information
      const response = await axios.patch(`/api/users/${selectedUser.id}/`, payload);
      
      // Then, update password only if password was provided
      if (userPassword.new_password) {
        if (selectedUser.id === user.id) {
          await axios.post(`/api/users/set_password/`, {
            current_password: userPassword.current_password || '',
            new_password: userPassword.new_password
          });
        } else {
          await axios.post(`/api/users/${selectedUser.id}/set_password_by_admin/`, {
            new_password: userPassword.new_password
          });
        }
      }
      
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? { ...u, ...response.data } : u)));
      setSelectedUser((prev) => prev ? { ...prev, ...response.data } : prev);
      
      const successMsg = userPassword.new_password 
        ? 'User information and password updated successfully.' 
        : 'User information updated successfully.';
      setUserMessage(successMsg);
      setUserPassword({ current_password: '', new_password: '', confirm_password: '' });
      setTimeout(() => closeUserModal(), 1500);
    } catch (error) {
      console.error('Error updating user:', error);
      setUserMessage('Unable to update user information. Please try again.');
    } finally {
      setUserSaving(false);
    }
  };

  const handleSaveUserPassword = async () => {
    if (!selectedUser) return;
    if (userPassword.new_password !== userPassword.confirm_password) {
      setUserMessage('New passwords do not match.');
      return;
    }
    setUserPasswordSaving(true);
    setUserMessage('');
    try {
      if (selectedUser.id === user.id) {
        await axios.post(`/api/users/set_password/`, {
          current_password: userPassword.current_password || '',
          new_password: userPassword.new_password
        });
      } else {
        await axios.post(`/api/users/${selectedUser.id}/set_password_by_admin/`, {
          new_password: userPassword.new_password
        });
      }
      setUserMessage('Password changed successfully.');
      setUserPassword({ new_password: '', confirm_password: '' });
    } catch (error) {
      console.error('Error changing user password:', error);
      setUserMessage('Unable to change password. Please try again.');
    } finally {
      setUserPasswordSaving(false);
    }
  };

  const toggleUsers = () => setExpandedUsers(!expandedUsers);
  const toggleProjects = () => setExpandedProjects(!expandedProjects);
  const toggleDuplicates = () => setExpandedDuplicates(!expandedDuplicates);
  const toggleMentees = () => setExpandedMentees(!expandedMentees);
  const toggleMentorProjects = () => setExpandedMentorProjects(!expandedMentorProjects);

  const getProjectStudents = (projectId) => {
    return projectUsers
      .filter((relation) => relation.project === projectId)
      .map((relation) => relation.user_name);
  };

  const openProjectDetails = (project) => {
    setSelectedProject(project);
    setShowProjectDetailsModal(true);

    if (project.is_flagged_duplicate) {
      fetchSimilarProjects(project.id);
    } else {
      setSimilarProjects([]);
    }
    fetchComments(project.id);
  };

  const fetchComments = async (projectId) => {
    setLoadingComments(true);
    try {
      const response = await axios.get(`/api/comments/?project=${projectId}`);
      setComments(response.data.results || response.data);
    } catch (error) {
      console.error('Error fetching comments:', error);
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedProject) return;
    setSubmittingComment(true);
    try {
      const response = await axios.post('/api/comments/', {
        project: selectedProject.id,
        content: newComment
      });
      setComments([response.data, ...comments]);
      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
    } finally {
      setSubmittingComment(false);
    }
  };

  const fetchSimilarProjects = async (projectId) => {
    setLoadingSimilar(true);
    try {
      const response = await axios.get(`/api/duplicate-flags/?project=${projectId}`);

      let flags = [];
      if (Array.isArray(response.data)) {
        flags = response.data;
      } else if (response.data.results) {
        flags = response.data.results;
      }

      const similarProjectsWithFlags = [];
      for (const flag of flags) {
        try {
          const projectResponse = await axios.get(`/api/projects/${flag.similar_project}/`);
          similarProjectsWithFlags.push({
            ...projectResponse.data,
            similarity_score: flag.similarity_score,
            flag_id: flag.id,
            reviewed: flag.reviewed,
            reviewed_by: flag.reviewed_by,
            reviewed_at: flag.reviewed_at
          });
        } catch (error) {
          console.error(`Error fetching project ${flag.similar_project}:`, error);
        }
      }

      setSimilarProjects(similarProjectsWithFlags);
    } catch (error) {
      console.error('Error fetching similar projects:', error);
      setSimilarProjects([]);
    } finally {
      setLoadingSimilar(false);
    }
  };

  const markFlagReviewed = async (flagId) => {
    try {
      await axios.post(`/api/duplicate-flags/${flagId}/mark_reviewed/`);
      setDuplicates((prev) =>
        prev.map((flag) => (flag.id === flagId ? { ...flag, reviewed: true } : flag))
      );
      setSimilarProjects((prev) =>
        prev.map((project) =>
          project.flag_id === flagId ? { ...project, reviewed: true } : project
        )
      );
    } catch (error) {
      console.error('Error marking flag as reviewed:', error);
    }
  };

  const handleProjectStatusChange = async (projectId, newStatus) => {
    setProjectSaving(true);
    setProjectMessage('');
    try {
      const response = await axios.patch(`/api/projects/${projectId}/`, { status: newStatus });
      setProjects((prevProjects) =>
        prevProjects.map((project) =>
          project.id === projectId ? { ...project, ...response.data } : project
        )
      );
      setSelectedProject((prevProject) =>
        prevProject && prevProject.id === projectId ? { ...prevProject, ...response.data } : prevProject
      );
      setProjectMessage('Project status updated successfully.');
    } catch (error) {
      console.error('Error updating project status:', error);
      setProjectMessage('Unable to update project status. Please try again.');
    } finally {
      setProjectSaving(false);
    }
  };

  const mentors = users.filter((u) => u.role === 'mentor');
  const students = users.filter((u) => u.role === 'student');
  const flaggedProjects = projects.filter((project) => project.is_flagged_duplicate);
  const normalProjects = projects.filter((project) => !project.is_flagged_duplicate);
  const getProjectDuplicateFlags = (projectId) => (
    duplicates.filter((flag) => flag.project === projectId)
  );

  const formatRegistrationNumbers = (registrationNumbers) => {
    if (!Array.isArray(registrationNumbers) || registrationNumbers.length === 0) {
      return 'Reg: N/A';
    }
    return `Reg: ${registrationNumbers.join(', ')}`;
  };

  return (
    <div className="dashboard-container admin-dashboard">
      <nav className="navbar navbar-expand-lg navbar-light bg-white fixed-top">
        <div className="container-fluid">
          <span className="navbar-brand d-flex align-items-center">
            <img src={nitLogo} alt="NIT Logo" style={{ width: 40, height: 40, marginRight: 8 }} />
            <span>FYPMS - Coordinator Dashboard</span>
          </span>
          <div className="dropdown ms-auto" style={{ cursor: 'pointer' }}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              onClick={() => setShowUserMenu((prev) => !prev)}
              id="userMenuButton"
              aria-expanded={showUserMenu}
            >
              <span style={{ fontSize: '1rem', color: '#333' }}>
                {profile?.username || profile?.last_name || 'Coordinator'}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#666', transform: showUserMenu ? 'rotate(180deg)' : 'rotate(90deg)', transition: 'transform 0.3s ease', display: 'inline-block' }}>Λ</span>
            </div>
            <ul className={`dropdown-menu ${showUserMenu ? 'show' : ''}`} style={{ width: '140px', position: 'fixed', right: '0', top: '70px', marginRight: '10px', padding: '5px 0' }} aria-labelledby="userMenuButton">
              <li>
                <button className="dropdown-item" style={{ fontSize: '0.9rem', padding: '5px 10px' }} onClick={() => { setProfileExpanded(true); setShowUserMenu(false); }}>
                  Profile
                </button>
              </li>
              <li>
                <button className="dropdown-item" style={{ fontSize: '0.9rem', padding: '5px 10px' }} onClick={() => { setShowChangePassword(true); setShowUserMenu(false); }}>
                  Change Password
                </button>
              </li>
              <li><hr className="dropdown-divider" style={{ margin: '4px 0' }} /></li>
              <li>
                <button className="dropdown-item" style={{ fontSize: '0.9rem', padding: '5px 10px' }} onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      <div className="container mt-5">
        <div className="welcome-section">
          <h1>
            Welcome back, <span className="role-name">{profile.first_name || profile.username || 'Coordinator'}</span>.
          </h1>
          <p className="lead mb-0">View system statistics and analytics</p>

          <hr />
          {loading ? (
            <p>Loading stats...</p>
          ) : (
            <div className="row">
              <div className="col-md-3">
                <div className="card text-center">
                  <div className="card-body">
                    <h3>{stats.totalUsers || 0}</h3>
                    <p>Total Users</p>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card text-center">
                  <div className="card-body">
                    <h3>{stats.totalProjects || 0}</h3>
                    <p>Total Projects</p>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card text-center">
                  <div className="card-body">
                    <h3>{stats.approvedProjects || 0}</h3>
                    <p>Approved Projects</p>
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="card text-center">
                  <div className="card-body">
                    <h3>{stats.flaggedDuplicates || 0}</h3>
                    <p>Flagged Duplicates</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="row mt-5">

          {/* Profile Modal */}
          {profileExpanded && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 1000
            }} onClick={() => setProfileExpanded(false)}>
              <div style={{
                backgroundColor: 'white',
                borderRadius: '8px',
                padding: '30px',
                width: '90%',
                maxWidth: '500px',
                maxHeight: '80vh',
                overflow: 'auto',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
              }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <h5 style={{ margin: 0 }}>👤 Profile Settings</h5>
                  <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setProfileExpanded(false)}>
                    ✕
                  </button>
                </div>
                <hr />
                <div>
                  <p><strong>Username:</strong> {profile.username || 'N/A'}</p>
                  <p><strong>Role:</strong> {profile.role || 'N/A'}</p>
                  <div className="mb-3">
                    <label className="form-label"><strong>First Name</strong></label>
                    <input
                      type="text"
                      className="form-control"
                      value={profile.first_name || ''}
                      disabled
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label"><strong>Last Name</strong></label>
                    <input
                      type="text"
                      className="form-control"
                      value={profile.last_name || ''}
                      disabled
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label"><strong>Middle Name</strong></label>
                    <input
                      type="text"
                      name="middle_name"
                      className="form-control"
                      value={profileDraft.middle_name}
                      onChange={handleProfileDraftChange}
                      disabled={!editingProfile}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label"><strong>Email Address</strong></label>
                    <input
                      type="email"
                      name="email"
                      className="form-control"
                      value={profileDraft.email}
                      onChange={handleProfileDraftChange}
                      disabled={!editingProfile}
                    />
                  </div>
                  {editingProfile ? (
                    <div className="d-flex gap-2">
                      <button className="btn btn-primary" onClick={handleSaveProfile} disabled={profileSaving}>
                        {profileSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        onClick={() => {
                          setEditingProfile(false);
                          setProfileDraft({
                            middle_name: profile.middle_name || '',
                            email: profile.email || ''
                          });
                        }}
                        disabled={profileSaving}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button className="btn btn-secondary" onClick={() => setEditingProfile(true)}>
                      Edit Details
                    </button>
                  )}
                  {profileMessage && <p className={`mt-3 ${profileMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>{profileMessage}</p>}
                </div>
              </div>
            </div>
          )}

          {/* Change Password Modal */}
          {showChangePassword && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 1000
            }} onClick={() => setShowChangePassword(false)}>
              <div style={{
                backgroundColor: 'white',
                borderRadius: '8px',
                padding: '30px',
                width: '90%',
                maxWidth: '500px',
                maxHeight: '80vh',
                overflow: 'auto',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
              }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <h5 style={{ margin: 0 }}>🔒 Change Password</h5>
                  <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setShowChangePassword(false)}>
                    ✕
                  </button>
                </div>
                <hr />
                <div>
                  <div className="mb-3">
                    <label className="form-label"><strong>Current Password</strong></label>
                    <input
                      type="password"
                      name="current_password"
                      className="form-control"
                      value={passwordData.current_password}
                      onChange={handlePasswordChange}
                      placeholder="Enter current password"
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label"><strong>New Password</strong></label>
                    <input
                      type="password"
                      name="new_password"
                      className="form-control"
                      value={passwordData.new_password}
                      onChange={handlePasswordChange}
                      placeholder="Enter new password"
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label"><strong>Confirm New Password</strong></label>
                    <input
                      type="password"
                      name="confirm_password"
                      className="form-control"
                      value={passwordData.confirm_password}
                      onChange={handlePasswordChange}
                      placeholder="Confirm new password"
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button className="btn btn-primary" onClick={handleSavePassword} disabled={passwordSaving}>
                      {passwordSaving ? 'Changing...' : 'Change Password'}
                    </button>
                    <button
                      className="btn btn-outline-secondary"
                      onClick={() => {
                        setShowChangePassword(false);
                        setPasswordData({
                          current_password: '',
                          new_password: '',
                          confirm_password: ''
                        });
                        setPasswordMessage('');
                      }}
                      disabled={passwordSaving}
                    >
                      Cancel
                    </button>
                  </div>
                  {passwordMessage && <p className={`mt-3 ${passwordMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>{passwordMessage}</p>}
                </div>
              </div>
            </div>
          )}

          <div className="col-md-12 mb-4">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleUsers}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}> Manage Users</h5>
                    <p className="card-text">View and manage all system users</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d32',
                      transform: expandedUsers ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.03s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedUsers && (
                  <>
                    <hr />
                    {loading ? (
                      <p>Loading users...</p>
                    ) : (
                      <>
                        <div className="mb-4">
                          <h6>Mentors</h6>
                          {mentors.length > 0 ? (
                            <div className="table-responsive">
                              <table className="table table-striped">
                                <thead>
                                  <tr>
                                    <th>Name</th>
                                    <th>Username</th>
                                    <th>Email</th>
                                    <th>Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {mentors.map((mentor) => (
                                    <tr key={mentor.id}>
                                      <td>{mentor.first_name} {mentor.middle_name} {mentor.last_name}</td>
                                      <td>{mentor.username}</td>
                                      <td>{mentor.email}</td>
                                      <td>
                                        <button className="btn btn-sm btn-primary" onClick={() => openUserModal(mentor)}>
                                          Edit
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p>No mentors found.</p>
                          )}
                        </div>

                        <div>
                          <h6>Students</h6>
                          {students.length > 0 ? (
                            <div className="table-responsive">
                              <table className="table table-striped">
                                <thead>
                                  <tr>
                                    <th>Name</th>
                                    <th>Username</th>
                                    <th>Email</th>
                                    <th>Registration #</th>
                                    <th>Mentor</th>
                                    <th>Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {students.map((student) => (
                                    <tr key={student.id}>
                                      <td>{student.first_name} {student.middle_name} {student.last_name}</td>
                                      <td>{student.username}</td>
                                      <td>{student.email}</td>
                                      <td>{student.registration_number || 'N/A'}</td>
                                      <td>{student.mentor_info ? `${student.mentor_info.first_name} ${student.mentor_info.last_name}` : 'Not assigned'}</td>
                                      <td>
                                        <button className="btn btn-sm btn-primary" onClick={() => openUserModal(student)}>
                                          Edit
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p>No students found.</p>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {showUserModal && selectedUser && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000
          }} onClick={closeUserModal}>
            <div style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              padding: '30px',
              width: '90%',
              maxWidth: '600px',
              maxHeight: '90vh',
              overflow: 'auto',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
            }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <h5 style={{ margin: 0 }}>Edit User Profile</h5>
                  <small className="text-muted">{selectedUser.username} ({selectedUser.role})</small>
                </div>
                <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={closeUserModal}>
                  ✕
                </button>
              </div>
              <hr />
              <div>
                <div className="mb-3">
                  <label className="form-label"><strong>First Name</strong></label>
                  <input
                    type="text"
                    name="first_name"
                    className="form-control"
                    value={userDraft.first_name}
                    onChange={handleUserDraftChange}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label"><strong>Middle Name</strong></label>
                  <input
                    type="text"
                    name="middle_name"
                    className="form-control"
                    value={userDraft.middle_name}
                    onChange={handleUserDraftChange}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label"><strong>Last Name</strong></label>
                  <input
                    type="text"
                    name="last_name"
                    className="form-control"
                    value={userDraft.last_name}
                    onChange={handleUserDraftChange}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label"><strong>Email</strong></label>
                  <input
                    type="email"
                    name="email"
                    className="form-control"
                    value={userDraft.email}
                    onChange={handleUserDraftChange}
                  />
                </div>
                {selectedUser.role === 'student' && (
                  <>
                    <div className="mb-3">
                      <label className="form-label"><strong>Registration Number</strong></label>
                      <input
                        type="text"
                        name="registration_number"
                        className="form-control"
                        value={userDraft.registration_number}
                        onChange={handleUserDraftChange}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label"><strong>Assigned Mentor</strong></label>
                      <select
                        name="mentor"
                        className="form-select"
                        value={userDraft.mentor || ''}
                        onChange={handleUserDraftChange}
                      >
                        <option value="">No mentor assigned</option>
                        {mentors.map((mentor) => (
                          <option key={mentor.id} value={mentor.id}>
                            {mentor.first_name} {mentor.middle_name} {mentor.last_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div className="d-flex gap-2 mb-3">
                  <button className="btn btn-primary" onClick={handleSaveUser} disabled={userSaving}>
                    {userSaving ? 'Saving...' : 'Save User'}
                  </button>
                  <button className="btn btn-outline-secondary" onClick={closeUserModal} disabled={userSaving}>
                    Cancel
                  </button>
                </div>
                <hr />
                <h6>Password</h6>
                {selectedUser.id === user.id && (
                  <div className="mb-3">
                    <label className="form-label"><strong>Current Password</strong></label>
                    <input
                      type="password"
                      name="current_password"
                      className="form-control"
                      value={userPassword.current_password || ''}
                      onChange={handleUserPasswordChange}
                    />
                  </div>
                )}
                <div className="mb-3">
                  <label className="form-label"><strong>New Password</strong></label>
                  <input
                    type="password"
                    name="new_password"
                    className="form-control"
                    value={userPassword.new_password}
                    onChange={handleUserPasswordChange}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label"><strong>Confirm Password</strong></label>
                  <input
                    type="password"
                    name="confirm_password"
                    className="form-control"
                    value={userPassword.confirm_password}
                    onChange={handleUserPasswordChange}
                  />
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-secondary" onClick={handleSaveUserPassword} disabled={userPasswordSaving}>
                    {userPasswordSaving ? 'Saving...' : 'Save Password'}
                  </button>
                </div>
                {userMessage && <p className={`mt-3 ${userMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>{userMessage}</p>}
              </div>
            </div>
          </div>
        )}

        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleProjects}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>📋 Unflagged Projects</h5>
                    <p className="card-text">Review and manage projects that are not flagged as duplicates</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d30',
                      transform: expandedProjects ? 'rotate(360deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.05s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedProjects && (
                  <>
                    <hr />
                    {loading ? (
                      <p>Loading projects...</p>
                    ) : projects.length > 0 ? (
                      <>
                        <div>
                          <h6>Unflagged Projects</h6>
                          {normalProjects.length > 0 ? (
                            <div className="list-group">
                              {normalProjects.map((project) => (
                                <div
                                  key={project.id}
                                  className="list-group-item"
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => openProjectDetails(project)}
                                >
                                  <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                      <h6>{project.title}</h6>
                                      <p className="mb-1">
                                        <strong>Status:</strong> {project.status}
                                      </p>
                                      <small className="text-muted">
                                        Type: {project.project_type_name || 'N/A'} | Year: {project.year}
                                      </small>
                                    </div>
                                    <i className="bi bi-eye" style={{ fontSize: '1.4em', color: '#007bff' }}></i>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p>No non-flagged projects found.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <p>No projects found.</p>
                    )}
                    {projectMessage && <p className="mt-3 text-success">{projectMessage}</p>}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleDuplicates}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>⚠️ Duplicate Review</h5>
                    <p className="card-text">Review and manage flagged duplicate projects</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d32',
                      transform: expandedDuplicates ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.03s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedDuplicates && (
                  <>
                    <hr />
                    {loading ? (
                      <p>Loading duplicates...</p>
                    ) : flaggedProjects.length > 0 ? (
                      <div className="list-group">
                        {flaggedProjects.map((project) => (
                          <div
                            key={project.id}
                            className="list-group-item"
                            style={{ cursor: 'pointer' }}
                            onClick={() => openProjectDetails(project)}
                          >
                            <div className="d-flex justify-content-between align-items-center">
                              <div>
                                <h6>{project.title}</h6>
                                <p className="mb-1">
                                  <strong>Status:</strong> {project.status}
                                </p>
                                {getProjectDuplicateFlags(project.id).length > 0 && (
                                  <p className="mb-1 text-muted">
                                    <strong>Similar to:</strong>{' '}
                                    {getProjectDuplicateFlags(project.id)
                                      .map((flag) => `${flag.similar_project_title} (${(flag.similarity_score * 100).toFixed(1)}%) - ${formatRegistrationNumbers(flag.similar_project_registration_numbers)}`)
                                      .join(', ')}
                                  </p>
                                )}
                                <small className="text-muted">
                                  Type: {project.project_type_name || 'N/A'} | Year: {project.year}
                                </small>
                              </div>
                              <i className="bi bi-eye" style={{ fontSize: '1.4em', color: '#007bff' }}></i>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>No flagged duplicates.</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mentor Functionality for Coordinators */}
        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleMentees}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>👨‍🎓 My Mentees</h5>
                    <p className="card-text">View and manage your assigned students</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d30',
                      transform: expandedMentees ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.05s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedMentees && (
                  <>
                    <hr />
                    {loading ? (
                      <p>Loading students...</p>
                    ) : mentees.length > 0 ? (
                      <ul style={{ marginBottom: 0 }}>
                        {mentees.map((student) => (
                          <li key={student.id} className="mb-3">
                            <strong>{student.first_name} {student.middle_name} {student.last_name}</strong>
                            <br />
                            <small style={{ color: '#666' }}>{student.email}</small>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No students assigned yet.</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleMentorProjects}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>📁 My Mentee Projects</h5>
                    <p className="card-text">Review projects from your assigned students</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d30',
                      transform: expandedMentorProjects ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.05s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedMentorProjects && (
                  <>
                    <hr />
                    {loading ? (
                      <p>Loading projects...</p>
                    ) : mentorProjects.length > 0 ? (
                      <div className="list-group">
                        {mentorProjects.map((project) => (
                          <div
                            key={project.id}
                            className="list-group-item"
                            style={{ cursor: 'pointer' }}
                            onClick={() => openProjectDetails(project)}
                          >
                            <div className="d-flex justify-content-between align-items-center">
                              <div>
                                <h6>{project.title}</h6>
                                <p className="mb-1">
                                  <strong>Status:</strong> {project.status} | <strong>Students:</strong>{' '}
                                  {getProjectStudents(project.id).join(', ') || 'No students assigned'}
                                </p>
                                {project.is_flagged_duplicate && getProjectDuplicateFlags(project.id).length > 0 && (
                                  <p className="mb-1 text-muted">
                                    <strong>Similar to:</strong>{' '}
                                    {getProjectDuplicateFlags(project.id)
                                      .map((flag) => `${flag.similar_project_title} (${(flag.similarity_score * 100).toFixed(1)}%) - ${formatRegistrationNumbers(flag.similar_project_registration_numbers)}`)
                                      .join(', ')}
                                  </p>
                                )}
                                <small className="text-muted">
                                  Type: {project.project_type_name || 'N/A'} | Year: {project.year}
                                </small>
                              </div>
                              <i className="bi bi-eye" style={{ fontSize: '1.4em', color: '#007bff' }}></i>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>No projects found for your students.</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="row mt-4">
          <div className="col-md-6">
            <div className="card dashboard-card">
              <div className="card-body">
                <h5 className="card-title">⚙️ Settings</h5>
                <p className="card-text">Configure system settings and parameters</p>
                <button className="btn btn-secondary" onClick={() => { setShowSettingsModal(true); setSettingsMessage(''); }}>
                  Open Settings
                </button>
              </div>
            </div>
          </div>

          <div className="col-md-6">
            <div className="card dashboard-card">
              <div className="card-body">
                <h5 className="card-title">🔄 Bulk Operations</h5>
                <p className="card-text">Perform bulk operations like mentor assignment and data export</p>
                <button className="btn btn-secondary" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showSettingsModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }} onClick={() => setShowSettingsModal(false)}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '30px',
            width: '90%',
            maxWidth: '640px',
            maxHeight: '85vh',
            overflow: 'auto',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h5 style={{ margin: 0 }}>System Settings</h5>
              <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setShowSettingsModal(false)}>
                ✕
              </button>
            </div>
            <hr />
            <div className="mb-3">
              <label className="form-label"><strong>Duplicate Algorithm</strong></label>
              <select
                className="form-select"
                name="duplicate_algorithm"
                value={settingsDraft.duplicate_algorithm}
                onChange={handleSettingsChange}
              >
                <option value="HYBRID">Hybrid</option>
                <option value="EMBEDDING">Embedding</option>
                <option value="TFIDF">TF-IDF</option>
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label"><strong>Search Years Back</strong></label>
              <input
                type="number"
                min="1"
                name="duplicate_search_years_back"
                className="form-control"
                value={settingsDraft.duplicate_search_years_back}
                onChange={handleSettingsChange}
              />
            </div>
            <div className="mb-3">
              <label className="form-label"><strong>Similarity Threshold</strong></label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                name="duplicate_similarity_threshold"
                className="form-control"
                value={settingsDraft.duplicate_similarity_threshold}
                onChange={handleSettingsChange}
              />
            </div>
            <div className="mb-3">
              <label className="form-label"><strong>Auto-Flag Threshold</strong></label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                name="duplicate_auto_flag_threshold"
                className="form-control"
                value={settingsDraft.duplicate_auto_flag_threshold}
                onChange={handleSettingsChange}
              />
            </div>
            <div className="row">
              <div className="col-md-6 mb-3">
                <label className="form-label"><strong>Semantic Weight</strong></label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  name="duplicate_semantic_weight"
                  className="form-control"
                  value={settingsDraft.duplicate_semantic_weight}
                  onChange={handleSettingsChange}
                  disabled={settingsDraft.duplicate_algorithm !== 'HYBRID'}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="form-label"><strong>Lexical Weight</strong></label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  name="duplicate_lexical_weight"
                  className="form-control"
                  value={settingsDraft.duplicate_lexical_weight}
                  onChange={handleSettingsChange}
                  disabled={settingsDraft.duplicate_algorithm !== 'HYBRID'}
                />
              </div>
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-primary" onClick={handleSaveSettings} disabled={settingsSaving}>
                {settingsSaving ? 'Saving...' : 'Save Settings'}
              </button>
              <button className="btn btn-outline-secondary" onClick={() => setShowSettingsModal(false)} disabled={settingsSaving}>
                Close
              </button>
            </div>
            {settingsMessage && <p className={`mt-3 ${settingsMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>{settingsMessage}</p>}
          </div>
        </div>
      )}

      {showProjectDetailsModal && selectedProject && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }} onClick={() => setShowProjectDetailsModal(false)}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '30px',
            width: '90%',
            maxWidth: '600px',
            maxHeight: '80vh',
            overflow: 'auto',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h5 style={{ margin: 0 }}>{selectedProject.title}</h5>
              <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setShowProjectDetailsModal(false)}>
                ✕
              </button>
            </div>
            <hr />
            <div>
              <div className="mb-3">
                <p><strong>Status:</strong> {selectedProject.status}</p>
                <p><strong>Project Type:</strong> {selectedProject.project_type_name || 'N/A'}</p>
                <p><strong>Year:</strong> {selectedProject.year}</p>
              </div>

              <div className="mb-3">
                <p><strong>Main Objective:</strong> {selectedProject.main_objective || 'N/A'}</p>
              </div>

              <div className="mb-3">
                <p><strong>Specific Objectives:</strong></p>
                {Array.isArray(selectedProject.specific_objectives) && selectedProject.specific_objectives.length > 0 ? (
                  <ul>
                    {selectedProject.specific_objectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                ) : (
                  <p>N/A</p>
                )}
              </div>

              <div className="mb-3">
                <p><strong>Project Description:</strong> {selectedProject.project_description || 'N/A'}</p>
              </div>

              <div className="mb-3">
                <p><strong>Implementation Details:</strong> {selectedProject.implementation_details || 'N/A'}</p>
              </div>

              <div className="mb-3">
                <p><strong>Flagged Duplicate:</strong> {selectedProject.is_flagged_duplicate ? 'Yes' : 'No'}</p>
              </div>

              {selectedProject.is_flagged_duplicate && (
                <div className="mb-3">
                  <h6>🔍 Similar Projects</h6>
                  {loadingSimilar ? (
                    <p>Loading similar projects...</p>
                  ) : similarProjects.length > 0 ? (
                    <div className="list-group">
                      {similarProjects.map((similarProject) => (
                        <div key={similarProject.id} className="list-group-item">
                          <div className="d-flex justify-content-between align-items-start">
                            <div className="flex-grow-1">
                              <h6 className="mb-1">{similarProject.title}</h6>
                              <p className="mb-1">
                                <strong>Similarity:</strong> {(similarProject.similarity_score * 100).toFixed(1)}% |
                                <strong> Status:</strong> {similarProject.status} |
                                <strong> Year:</strong> {similarProject.year}
                              </p>
                              {similarProject.reviewed && (
                                <div className="mt-2">
                                  <span className="badge bg-success">Reviewed</span>
                                </div>
                              )}
                            </div>
                            <div className="d-flex flex-column gap-2">
                              {!similarProject.reviewed && (
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => markFlagReviewed(similarProject.flag_id)}
                                >
                                  Mark Reviewed
                                </button>
                              )}
                              <button
                                className="btn btn-sm btn-outline-info"
                                onClick={() => {
                                  setShowProjectDetailsModal(false);
                                  setTimeout(() => openProjectDetails(similarProject), 100);
                                }}
                              >
                                View Details
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted">No similar projects found.</p>
                  )}
                </div>
              )}

              <div className="mb-3">
                <label className="form-label"><strong>Change Status</strong></label>
                <select
                  className="form-select"
                  value={selectedProject.status}
                  onChange={(e) => handleProjectStatusChange(selectedProject.id, e.target.value)}
                  disabled={projectSaving}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <h6>Comments</h6>
                <div className="card p-3 mb-3 bg-light">
                  <div className="mb-3">
                    <textarea
                      className="form-control"
                      rows="3"
                      placeholder="Add a comment..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      disabled={submittingComment}
                    ></textarea>
                  </div>
                  <div className="d-flex justify-content-end">
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handleAddComment}
                      disabled={submittingComment || !newComment.trim()}
                    >
                      {submittingComment ? 'Posting...' : 'Post Comment'}
                    </button>
                  </div>
                </div>

                {loadingComments ? (
                  <p className="text-muted text-center"><small>Loading comments...</small></p>
                ) : comments.length > 0 ? (
                  <div className="d-flex flex-column gap-3">
                    {comments.map((comment) => (
                      <div key={comment.id} className="p-3 border rounded">
                        <div className="d-flex justify-content-between mb-2">
                          <strong>{comment.author_name} <span className="badge bg-secondary ms-1">{comment.author_role}</span></strong>
                          <small className="text-muted">{new Date(comment.created_at).toLocaleString()}</small>
                        </div>
                        <p className="mb-0 text-break" style={{ whiteSpace: 'pre-wrap' }}>{comment.content}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted text-center"><small>No comments yet.</small></p>
                )}
              </div>

              {projectMessage && <p className={`mt-3 ${projectMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>{projectMessage}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CoordinatorDashboard;
