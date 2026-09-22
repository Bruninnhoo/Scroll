import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { uploadsApi } from '../api/uploads';
import { api } from '../api/client';
import { Navbar } from '../components/Navbar';
import { ConfirmModal } from '../components/ConfirmModal';

function getInitials(username) {
  return username ? username.slice(0, 2).toUpperCase() : '??';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [deleteOpen, setDeleteOpen]     = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      await api.delete('/users/me');
      logout();
      navigate('/', { replace: true });
    } catch {
      toast.error('Erro', 'Não foi possível deletar a conta. Tente novamente.');
      setDeleteOpen(false);
    } finally {
      setDeleteLoading(false);
    }
  };

  const [form, setForm] = useState({
    username: '',
    email: '',
    avatar_url: '',
    password: '',
    current_password: '',
  });
  const [loading, setLoading]             = useState(false);
  const [avatarKey, setAvatarKey]         = useState(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState(null);
  const [errors, setErrors]               = useState([]);
  const avatarFileRef                     = useRef(null);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        username: user.username || '',
        email: user.email || '',
        avatar_url: user.avatar_url || '',
      }));
    }
  }, [user]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors([]);
    setSuccess(false);
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingAvatarFile(file);
    setForm(prev => ({ ...prev, avatar_url: URL.createObjectURL(file) }));
    if (avatarFileRef.current) avatarFileRef.current.value = '';
  };

  const changingCredentials = form.email !== user?.email || form.password.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);

    if (changingCredentials && !form.current_password) {
      setErrors(['Para alterar e-mail ou senha, informe a senha atual.']);
      return;
    }

    let resolvedAvatarKey = avatarKey;
    if (pendingAvatarFile) {
      try {
        resolvedAvatarKey = await uploadsApi.uploadToR2(pendingAvatarFile, 'avatars', user?.avatar_key || null);
        setAvatarKey(resolvedAvatarKey);
        setPendingAvatarFile(null);
      } catch {
        toast.error('Erro', 'Não foi possível enviar a imagem.');
        return;
      }
    }

    const payload = {};
    if (form.username !== user?.username) payload.username = form.username;
    if (form.email !== user?.email)       payload.email = form.email;
    if (resolvedAvatarKey !== null) payload.avatar_key = resolvedAvatarKey;
    if (form.password)                    payload.password = form.password;
    if (form.current_password)            payload.current_password = form.current_password;

    if (Object.keys(payload).length === 0) {
      toast.info('Sem Alterações', 'Nenhum campo foi modificado.');
      return;
    }

    setLoading(true);
    try {
      await updateProfile(payload);
      setForm((prev) => ({ ...prev, password: '', current_password: '' }));
      toast.success('Pergaminho Atualizado', 'Suas informações foram salvas com sucesso.');
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) {
        setErrors(data.errors);
      } else if (data?.error) {
        setErrors([data.error]);
      } else {
        setErrors(['Não foi possível atualizar o pergaminho. Tente novamente.']);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page">
      <Navbar />

      <div className="container">

        {/* ── Header ── */}
        <div className="profile-header">
          <p className="profile-overline">Configurações</p>
          <h1 className="profile-heading">Meu Pergaminho</h1>
        </div>

        {/* ── Grid ── */}
        <div className="profile-grid">

          {/* Avatar sidebar */}
          <div className="profile-avatar-card">
            <input
              ref={avatarFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={handleAvatarUpload}
            />
            <div
              className="profile-avatar-large profile-avatar-clickable"
              onClick={() => avatarFileRef.current?.click()}
              title="Clique para trocar a foto"
            >
              {form.avatar_url ? (
                <img src={form.avatar_url} alt={user?.username} />
              ) : (
                <span className="profile-avatar-initials">
                  {getInitials(user?.username)}
                </span>
              )}
              <div className="profile-avatar-overlay">📷</div>
            </div>
            <div className="profile-username">{user?.username}</div>
            <div className="profile-email-display">{user?.email}</div>
            <div className="profile-member-since">
              Aventureiro desde<br />
              {formatDate(user?.created_at)}
            </div>
            <button
              className="btn btn-danger btn-sm profile-delete-btn"
              onClick={() => setDeleteOpen(true)}
            >
              Deletar Conta
            </button>
          </div>

          {/* Form */}
          <div className="profile-form-section">
            <div className="profile-section-title">Atualizar Informações</div>

            {errors.length > 0 && (
              <div className="auth-error" style={{ marginBottom: '1.25rem' }}>
                {errors.map((e, i) => <div key={i}>{e}</div>)}
              </div>
            )}

            <form className="profile-form" onSubmit={handleSubmit} noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="p-username">Nome de Aventureiro</label>
                  <input
                    id="p-username"
                    name="username"
                    type="text"
                    className="form-input"
                    value={form.username}
                    onChange={handleChange}
                    autoComplete="username"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="p-email">Endereço de Pergaminho</label>
                  <input
                    id="p-email"
                    name="email"
                    type="email"
                    className="form-input"
                    value={form.email}
                    onChange={handleChange}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="rune-divider" style={{ margin: '0.5rem 0' }}>
                <span className="rune-divider-symbol">ᛁ</span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="p-password">Nova Runa Secreta</label>
                <input
                  id="p-password"
                  name="password"
                  type="password"
                  className="form-input"
                  placeholder="Deixe em branco para manter"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
              </div>

              {changingCredentials && (
                <>
                  <div className="credential-change-notice">
                    ᛟ Para alterar e-mail ou senha, confirme sua runa atual abaixo.
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="p-current">Runa Atual (confirmação)</label>
                    <input
                      id="p-current"
                      name="current_password"
                      type="password"
                      className="form-input"
                      placeholder="••••••••"
                      value={form.current_password}
                      onChange={handleChange}
                      autoComplete="current-password"
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Gravando Runas...' : 'Salvar Pergaminho'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setForm({
                      username: user?.username || '',
                      email: user?.email || '',
                      avatar_url: user?.avatar_url || '',
                      password: '',
                      current_password: '',
                    });
                    setErrors([]);
                  }}
                >
                  Desfazer
                </button>
              </div>
            </form>
          </div>

        </div>

      </div>

      {deleteOpen && (
        <ConfirmModal
          title="Deletar Conta"
          message="Esta ação é permanente e não pode ser desfeita. Todos os seus dados serão apagados. Tem certeza?"
          confirmLabel={deleteLoading ? 'Deletando...' : 'Sim, deletar minha conta'}
          cancelLabel="Cancelar"
          danger
          onConfirm={handleDeleteAccount}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}
