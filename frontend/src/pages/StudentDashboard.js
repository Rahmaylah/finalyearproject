import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import axios from '../services/axiosConfig';
import '../styles/Dashboard.css';
import nitLogo from '../assets/nit.png';

function StudentDashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [mentor, setMentor] = useState(null);
  const [mentorExpanded, setMentorExpanded] = useState(false);
  const [project, setProject] = useState(null);
  const [projectTypes, setProjectTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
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

  // Form state for editing
  const [formData, setFormData] = useState({
    title: '',
    project_type: '',
    main_objective: '',
    specific_objectives: '',
    project_description: '',
    implementation_details: ''
  });

  // Fetch project types from database
  useEffect(() => {
    const fetchProjectTypes = async () => {
      try {
        const response = await axios.get('/api/project-types/');
        setProjectTypes(response.data.results || response.data);
      } catch (error) {
        console.error('Error fetching project types:', error);
      }
    };
    fetchProjectTypes();
  }, []);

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

  // Fetch projects and mentor info
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch user's projects directly (backend will filter by authenticated user)
        const projectsResponse = await axios.get('/api/projects/');

        if (projectsResponse.data.results && projectsResponse.data.results.length > 0) {
          // Get the first project (student should have max 1 project)
          const projectData = projectsResponse.data.results[0];
          setProject(projectData);
          
          // Initialize form with existing project data
          setFormData({
            title: projectData.title || '',
            project_type: projectData.project_type?.id || projectData.project_type || '',
            main_objective: projectData.main_objective || '',
            specific_objectives: projectData.specific_objectives?.join('--') || '',
            project_description: projectData.project_description || '',
            implementation_details: projectData.implementation_details || ''
          });
        } else {
          setProject(null);
          // Reset form for new project
          setFormData({
            title: '',
            project_type: '',
            main_objective: '',
            specific_objectives: '',
            project_description: '',
            implementation_details: ''
          });
        }

        // Set mentor info from user
        setMentor(user?.mentor_info);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchData();
    }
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
    } catch (error) {
      console.error('Error changing password:', error);
      if (error.response && error.response.data) {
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

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset form to original data
    if (project) {
      setFormData({
        title: project.title || '',
        project_type: project.project_type?.id || project.project_type || '',
        main_objective: project.main_objective || '',
        specific_objectives: project.specific_objectives?.join('--') || '',
        project_description: project.project_description || '',
        implementation_details: project.implementation_details || ''
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = async () => {
    try {
      // Convert specific_objectives string to array
      const specificObjArray = formData.specific_objectives
        ? formData.specific_objectives.split('--').map(obj => obj.trim()).filter(obj => obj)
        : [];

      const projectData = {
        title: formData.title,
        project_type: formData.project_type || null,
        main_objective: formData.main_objective,
        specific_objectives: specificObjArray,
        project_description: formData.project_description,
        implementation_details: formData.implementation_details,
        year: new Date().getFullYear(),
        status: 'proposed'
      };

      let response;
      if (project && project.id) {
        // Update existing project
        response = await axios.put(`/api/projects/${project.id}/`, projectData);
      } else {
        // Create new project
        response = await axios.post('/api/projects/', projectData);
      }

      setProject(response.data);
      setIsEditing(false);
      alert('Project saved successfully!');
    } catch (error) {
      console.error('Error saving project:', error);
      alert('Error saving project. Please try again.');
    }
  };


  return (
    <div className="dashboard-container student-dashboard">
      {/* App Bar */}
      <nav className="navbar navbar-expand-lg navbar-light bg-white fixed-top">
        <div className="container-fluid">
          <span className="navbar-brand d-flex align-items-center">
            <img src={nitLogo} alt="NIT Logo" style={{ width: 40, height: 40, marginRight: 8 }} />
            <span>FYPMS Portal</span>
          </span>
          <div className="dropdown ms-auto" style={{ cursor: 'pointer' }}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              onClick={() => setShowUserMenu((prev) => !prev)}
              id="userMenuButton"
              aria-expanded={showUserMenu}
            >
              <span style={{ fontSize: '1rem', color: '#333' }}>
                {profile?.username || user?.username || 'Student'}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#666', transform: showUserMenu ? 'rotate(180deg)' : 'rotate(90deg)', transition: 'transform 0.3s ease', display: 'inline-block' }}>
                Λ
              </span>
            </div>
            <ul className={`dropdown-menu ${showUserMenu ? 'show' : ''}`} style={{ minWidth: '140px', position: 'fixed', right: '0', top: '70px', marginRight: '10px', padding: '5px 0' }} aria-labelledby="userMenuButton">
              <li>
                <button className="dropdown-item" style={{ fontSize: '0.9rem', padding: '5px 10px' }} onClick={() => { setProfileExpanded(true); setShowUserMenu(false); }}>
                  Profile
                </button>
              </li>
              <li>
                <button className="dropdown-item" style={{ fontSize: '0.9rem', padding: '5px 10px' }} onClick={() => { setShowChangePassword(true); setShowUserMenu(false); setPasswordMessage(''); }}>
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

      <div className="container mt-2" style={{ paddingTop: '10px' }}>
        {/* Card 1: Mentor Information */}
        <div className="card dashboard-card mb-4">
          <div className="card-body">
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              cursor: mentor ? 'pointer' : 'default'
            }} onClick={() => mentor && setMentorExpanded(!mentorExpanded)}>
              <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' }}>
                <h5 className="card-title" style={{ marginBottom: 0 }}>
                  Mentor: {loading ? 'Loading...' : mentor ? `${mentor.first_name} ${mentor.last_name}` : 'Not assigned'}
                </h5>
                {mentor && <small className="text-muted d-block d-md-inline">{mentor.email}</small>}
              </div>
              {mentor && (
                <span style={{
                  fontSize: '1.0em',
                  color: '#474d53',
                  transform: mentorExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform 0.1s ease'
                }}>
                  ▶
                </span>
              )}
            </div>

            {mentorExpanded && mentor && (
              <>
                <div>                  
                  {mentor?.students && mentor.students.length > 0 && (
                    <>
                      <hr />
                      <h6><strong>Fellow mentees:</strong></h6>
                      <ul className="list-group list-group-flush">
                        {mentor.students
                          .filter(student => student.id !== user?.id)
                          .map(student => (
                          <li key={student.id} className="list-group-item d-flex justify-content-between align-items-center">
                            <div>
                              <strong>{student.first_name} {student.last_name}</strong>
                              <small className="text-muted d-block d-md-inline ms-md-2">{student.email}</small>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Card 2: Project Information */}
        <div className="card dashboard-card">
          <div className="card-body">
            {/* Button Section */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
              {isEditing ? (
                <>
                  <button className="btn btn-success me-2" onClick={handleSave}>
                    💾 Save
                  </button>
                  <button className="btn btn-secondary" onClick={handleCancel}>
                    ✕ Cancel
                  </button>
                </>
              ) : (
                <button
                  className={`btn ${project ? 'btn-primary' : 'btn-success'}`}
                  onClick={handleEditClick}
                >
                  {project ? '✏️ Edit project' : '➕ Add project'}
                </button>
              )}
            </div>

            {/* Project Display / Edit Form */}
            {isEditing ? (
              // Edit Mode
              <form>
                <div className="mb-3">
                  <label className="form-label"><strong>Project Title</strong></label>
                  <input
                    type="text"
                    className="form-control"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="Enter project title"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label"><strong>Project Type</strong></label>
                  <select
                    className="form-select"
                    name="project_type"
                    value={formData.project_type}
                    onChange={handleInputChange}
                  >
                    <option value="">Select a project type</option>
                    {projectTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label"><strong>Main Objective</strong></label>
                  <textarea
                    className="form-control"
                    name="main_objective"
                    value={formData.main_objective}
                    onChange={handleInputChange}
                    rows="2"
                    placeholder="Enter main objective"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label"><strong>Specific Objectives</strong></label>
                  <textarea
                    className="form-control"
                    name="specific_objectives"
                    value={formData.specific_objectives}
                    onChange={handleInputChange}
                    rows="3"
                    placeholder="Enter objectives separated by -- (double hyphen)&#10;Example: To implement data.--To integrate dataset.--To do so and so."
                  />
                  <small className="text-muted">Separate each objective with -- (double hyphen)</small>
                </div>

                <div className="mb-3">
                  <label className="form-label"><strong>Project Description</strong></label>
                  <textarea
                    className="form-control"
                    name="project_description"
                    value={formData.project_description}
                    onChange={handleInputChange}
                    rows="3"
                    placeholder="Enter project description"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label"><strong>Implementation Details</strong></label>
                  <textarea
                    className="form-control"
                    name="implementation_details"
                    value={formData.implementation_details}
                    onChange={handleInputChange}
                    rows="3"
                    placeholder="Enter implementation details"
                  />
                </div>
              </form>
            ) : project ? (
              // Display Mode - Project Exists
              <div>
                <div className="mb-3">
                  <h5><strong>📌Title: {project.title}</strong></h5>
                </div>

                <div className="mb-2">
                  <label className="form-label"><strong>Project Type:</strong></label>
                  <p>{project.project_type_name || project.project_type?.name || project.project_type || 'Not specified'}</p>
                </div>

                <div className="mb-2">
                  <label className="form-label"><strong>Main Objective:</strong></label>
                  <p>{project.main_objective || 'Not specified'}</p>
                </div>

                <div className="mb-2">
                  <label className="form-label"><strong>Specific Objectives:</strong></label>
                  {project.specific_objectives && project.specific_objectives.length > 0 ? (
                    <ul>
                      {project.specific_objectives.map((obj, idx) => (
                        <li key={idx}>{obj}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>Not specified</p>
                  )}
                </div>

                <div className="mb-2">
                  <label className="form-label"><strong>Project Description:</strong></label>
                  <p>{project.project_description || 'Not specified'}</p>
                </div>

                <div className="mb-2">
                  <label className="form-label"><strong>Implementation Details:</strong></label>
                  <p>{project.implementation_details || 'Not specified'}</p>
                </div>

                <div className="mb-2" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <label className="form-label"><strong>Status: </strong></label>                  
                  <span className="badge bg-secondary">{project.status}</span>
                </div>
              </div>
            ) : (
              // No Project - Display Message
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <h5>No Project Submitted Yet</h5>
                <p>Click the "Add Project" button above to submit your first project.</p>
              </div>
            )}
          </div>
        </div>
      </div>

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
          zIndex: 2000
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
    </div>
  );
}

export default StudentDashboard;