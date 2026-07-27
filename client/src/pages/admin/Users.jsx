import React, { useState, useEffect } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Users, Plus, Edit, Trash2, X, ShieldAlert, CheckCircle, UserPlus } from 'lucide-react';

const ROLE_BADGE = {
  admin:     'badge-amber',
  librarian: 'badge-emerald',
  teacher:   'badge-purple',
  student:   'badge-indigo',
};

const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const [showModal, setShowModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [status, setStatus] = useState('active');
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await apiGet('/admin/users');
      setUsers(data);
    } catch (err) {
      addToast(err.message || 'Failed to load users list', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleOpenAddModal = () => {
    setSelectedUser(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('student');
    setStatus('active');
    setShowModal(true);
  };

  const handleOpenEditModal = (user) => {
    setSelectedUser(user);
    setName(user.name);
    setEmail(user.email);
    setPassword('');
    setRole(user.role);
    setStatus(user.status);
    setShowModal(true);
  };

  const handleDelete = async (userId) => {
    if (!window.confirm('Delete this user? All their borrows, wishlist, and reviews records will be cleared.')) return;
    try {
      await apiDelete(`/admin/users/${userId}`);
      addToast('User deleted successfully', 'success');
      fetchUsers();
    } catch (err) {
      addToast(err.message || 'Failed to delete user', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = { name, email, role, status };
    if (password) payload.password = password;

    try {
      if (selectedUser) {
        await apiPut(`/admin/users/${selectedUser.id}`, payload);
        addToast('User updated successfully', 'success');
      } else {
        if (!password) { addToast('Password is required for new users', 'error'); setSaving(false); return; }
        payload.password = password;
        await apiPost('/admin/users', payload);
        addToast('User created successfully', 'success');
      }
      setShowModal(false);
      fetchUsers();
    } catch (err) {
      addToast(err.message || 'Failed to save user details', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (user) => {
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await apiPut(`/admin/users/${user.id}`, { status: newStatus });
      addToast(`User ${newStatus === 'active' ? 'activated' : 'suspended'} successfully`, 'success');
      fetchUsers();
    } catch (err) {
      addToast(err.message || 'Failed to toggle status', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Users size={22} style={{ color: 'var(--accent)' }} />
            User Credentials Directory
          </h1>
          <p className="page-subtitle">Add staff or student accounts, toggle suspensions, and manage system clearance levels.</p>
        </div>
        <button onClick={handleOpenAddModal} className="btn btn-primary" style={{ flexShrink: 0 }}>
          <UserPlus size={15} /> Add User
        </button>
      </div>

      {/* Users Table */}
      {loading ? (
        <div style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>System Role</th>
                  <th>Registered On</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const roleCls = ROLE_BADGE[u.role] || 'badge-slate';
                  const active = u.status === 'active';
                  return (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 650, color: 'var(--text-primary)', fontSize: '0.8rem' }}>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge ${roleCls}`}>{u.role}</span>
                      </td>
                      <td>{new Date(u.created_at).toLocaleDateString()}</td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          onClick={() => toggleStatus(u)}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                            padding: '3px 10px', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700,
                            background: active ? 'var(--success-bg)' : 'var(--danger-bg)',
                            color: active ? 'var(--success)' : 'var(--danger)',
                            border: `1px solid ${active ? 'var(--success-border)' : 'var(--danger-border)'}`,
                            cursor: 'pointer', transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = active ? 'var(--success-border)' : 'var(--danger-border)';
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = active ? 'var(--success-bg)' : 'var(--danger-bg)';
                          }}
                        >
                          {active ? <CheckCircle size={11} /> : <ShieldAlert size={11} />}
                          {active ? 'Active' : 'Suspended'}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem' }}>
                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="btn btn-ghost" style={{ padding: '0.3rem 0.5rem' }}
                            title="Edit Details"
                          >
                            <Edit size={12} />
                          </button>
                          <button
                            onClick={() => handleDelete(u.id)}
                            className="btn-danger-ghost"
                            style={{
                              width: '28px', height: '28px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', transition: 'all 0.15s'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'var(--danger-bg)'; }}
                            onMouseLeave={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'none'; }}
                            title="Delete Account"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit User */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[420px] mx-4 max-h-[90vh] overflow-y-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                {selectedUser ? 'Edit User Credentials' : 'Create Library User Account'}
              </span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label style={labelStyle}>Full Name</label>
                <input
                  type="text" required value={name} onChange={e => setName(e.target.value)}
                  className="input-field" placeholder="Jane Doe"
                />
              </div>

              <div>
                <label style={labelStyle}>Email Address</label>
                <input
                  type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  className="input-field" placeholder="jane@college.edu"
                />
              </div>

              <div>
                <label style={labelStyle}>
                  Password {selectedUser && '(Leave blank to keep existing)'}
                </label>
                <input
                  type="password" required={!selectedUser} value={password} onChange={e => setPassword(e.target.value)}
                  className="input-field" placeholder="••••••••"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={labelStyle}>System Role</label>
                  <select value={role} onChange={e => setRole(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="librarian">Librarian</option>
                    <option value="admin">System Admin</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border)', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-ghost">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? <span className="spinner-sm" /> : 'Save User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
