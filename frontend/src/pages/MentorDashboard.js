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

function MentorDashboard() {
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

  const [mentees, setMentees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectUsers, setProjectUsers] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedStudents, setExpandedStudents] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState(false);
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
      if (!user || !user.id) return;

      setLoading(true);
      try {
        const menteesResponse = await axios.get('/api/users/', {
          params: {
            mentor: user.id,
            role: 'student'
          }
        });
        const menteesData = menteesResponse.data.results || [];
        setMentees(menteesData);

        const projectsResponse = await axios.get('/api/projects/');
        const projectsData = projectsResponse.data.results || [];

        const projectUsersResponse = await axios.get('/api/project-users/');
        const projectUsersData = projectUsersResponse.data.results || [];
        setProjectUsers(projectUsersData);

        const duplicatesResponse = await axios.get('/api/duplicate-flags/');
        const duplicatesData = duplicatesResponse.data.results || [];
        setDuplicates(duplicatesData);

        const menteeIds = menteesData.map((student) => student.id);
        const relatedProjectIds = projectUsersData
          .filter((relation) => menteeIds.includes(relation.user))
          .map((relation) => relation.project);

        const filteredProjectIds = [...new Set(relatedProjectIds)];
        const filteredProjects = projectsData.filter((project) => filteredProjectIds.includes(project.id));

        setProjects(filteredProjects);
      } catch (error) {
        console.error('Error fetching mentor dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleProfileDraftChange = (event) => {
    const { name, value } = event.target;
    setProfileDraft((prev) => ({ ...prev, [name]: value }));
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

    if (passwordData.new_password.length < 8) {
      setPasswordMessage('New password must be at least 8 characters long.');
      setPasswordSaving(false);
      return;
    }

    try {
      const response = await axios.post('/api/users/set_password/', {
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
      if (error.response && error.response.data) {
        // Handle different error formats
        if (error.response.data.error) {
          setPasswordMessage(error.response.data.error);
        } else if (error.response.data.detail) {
          setPasswordMessage(error.response.data.detail);
        } else {
          setPasswordMessage('Unable to change password. Please try again.');
        }
      } else if (error.message) {
        setPasswordMessage(`Network error: ${error.message}`);
      } else {
        setPasswordMessage('Unable to change password. Please try again.');
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  const toggleStudents = () => setExpandedStudents((prev) => !prev);

  const toggleProjects = () => setExpandedProjects((prev) => !prev);

  const getProjectStudents = (projectId) => {
    return projectUsers
      .filter((relation) => relation.project === projectId)
      .map((relation) => relation.user_name);
  };

  const getProjectDuplicateFlags = (projectId) => (
    duplicates.filter((flag) => flag.project === projectId)
  );

  const formatRegistrationNumbers = (registrationNumbers) => {
    if (!Array.isArray(registrationNumbers) || registrationNumbers.length === 0) {
      return 'Reg: N/A';
    }
    return `Reg: ${registrationNumbers.join(', ')}`;
  };

  const openProjectDetails = (project) => {
    setSelectedProject(project);
    setShowProjectDetailsModal(true);
    // Fetch similar projects if this project is flagged as duplicate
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
      
      // Get the full project details for each similar project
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
      // Update the local state
      setSimilarProjects(prev => prev.map(project =>
        project.flag_id === flagId ? { ...project, reviewed: true } : project
      ));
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
      setProjectMessage('Project status updated successfully.');
    } catch (error) {
      console.error('Error updating project status:', error);
      setProjectMessage('Unable to update project status. Please try again.');
    } finally {
      setProjectSaving(false);
    }
  };

  const flaggedProjects = projects.filter((project) => project.is_flagged_duplicate);
  const normalProjects = projects.filter((project) => !project.is_flagged_duplicate);

  return (
    <div className="dashboard-container mentor-dashboard">
      <nav className="navbar navbar-expand-lg navbar-light bg-white fixed-top">
        <div className="container-fluid">
          <span className="navbar-brand d-flex align-items-center">
            <img src={nitLogo} alt="NIT Logo" style={{ width: 40, height: 40, marginRight: 8 }} />
            <span>FYPMS</span>
          </span>
          <div className="dropdown ms-auto" style={{ cursor: 'pointer' }}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              onClick={() => setShowUserMenu((prev) => !prev)}
              id="userMenuButton"
              aria-expanded={showUserMenu}
            >
              <span style={{ fontSize: '1rem', color: '#333' }}>
                {profile?.username || profile?.last_name || 'Mentor'}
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
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h5 style={{ margin: 0 }}>Personal Profile</h5>
              <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setProfileExpanded(false)}>
                ✕
              </button>
            </div>
            <hr />
            <div>
              <p><strong>First Name:</strong> {profile.first_name || 'N/A'}</p>
              <p><strong>Last Name:</strong> {profile.last_name || 'N/A'}</p>
              <div className="mb-3">
                <label className="form-label">Middle Name</label>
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
                <label className="form-label">Email Address</label>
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
                    Save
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
              {profileMessage && <p className="mt-3 text-success">{profileMessage}</p>}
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
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h5 style={{ margin: 0 }}>Change Password</h5>
              <button style={{ background: 'none', border: 'none', fontSize: '1.5em', cursor: 'pointer' }} onClick={() => setShowChangePassword(false)}>
                ✕
              </button>
            </div>
            <hr />
            <div>
              <div className="mb-3">
                <label className="form-label">Current Password</label>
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
                <label className="form-label">New Password</label>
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
                <label className="form-label">Confirm New Password</label>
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
              {passwordMessage && (
                <p className={`mt-3 ${passwordMessage.includes('successfully') ? 'text-success' : 'text-danger'}`}>
                  {passwordMessage}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="container mt-5">
        <div className="welcome-section">
          <h1>
            Welcome back, <span className="role-name">{profile.first_name || profile.username || 'Mentor'}</span>.
          </h1>
          <div className="lead">
            <div className="d-flex flex-column flex-lg-row align-items-start align-items-lg-center gap-2 gap-lg-4">
              <div className="d-flex align-items-center gap-3">
                <span>Mentees: <strong>{mentees.length}</strong></span>
                <span>Projects: <strong>{projects.length}</strong></span>
              </div>
              <span>Flagged duplicates: <strong>{flaggedProjects.length}</strong></span>
            </div>
          </div>
        </div>

        <div className="row mt-2">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleStudents}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>Mentees</h5>
                    <p className="card-text">View and manage your assigned students</p>
                  </div>
                  <span
                    style={{
                      fontSize: '1.5em',
                      color: '#2a2d30',
                      transform: expandedStudents ? 'rotate(360deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.05s ease'
                    }}
                  >
                    ▼
                  </span>
                </div>

                {expandedStudents && (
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

        <div className="row mt-2">
          <div className="col-md-12">
            <div className="card dashboard-card">
              <div className="card-body">
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                  onClick={toggleProjects}
                >
                  <div>
                    <h5 className="card-title" style={{ marginBottom: 0 }}>📁 Projects</h5>
                    <p className="card-text">Review flagged and normal projects from your students</p>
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
                        {flaggedProjects.length > 0 ? (
                          <div className="mb-4">
                            <h6>Flagged Projects</h6>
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
                                        <strong>Status:</strong> {project.status} | <strong>Students:</strong>{' '}
                                        {getProjectStudents(project.id).join(', ') || 'No students assigned'}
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
                          </div>
                        ) : (
                          <div className="mb-4">
                            <h6>Flagged Projects</h6>
                            <p className="text-muted">No flagged projects yet.</p>
                          </div>
                        )}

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
                                        <strong>Status:</strong> {project.status} | <strong>Students:</strong>{' '}
                                        {getProjectStudents(project.id).join(', ') || 'No students assigned'}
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
                      <p>No projects found for your students.</p>
                    )}
                    {projectMessage && <p className="mt-3 text-success">{projectMessage}</p>}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Project Details Modal */}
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
                <p><strong>Students:</strong> {getProjectStudents(selectedProject.id).join(', ') || 'No students assigned'}</p>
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
                              <small className="text-muted">
                                Students: {getProjectStudents(similarProject.id).join(', ') || 'No students assigned'}
                              </small>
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

export default MentorDashboard;
