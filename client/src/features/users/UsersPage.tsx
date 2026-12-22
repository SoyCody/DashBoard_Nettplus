import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Power, Search, ShieldCheck, UserPlus, UserRound, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { apiRequest } from '../../lib/api';
import type { AppRole } from '../auth/AuthContext';

type Permission = {
  modulo: string;
  ver: boolean;
  crear: boolean;
  editar: boolean;
  exportar: boolean;
};

type RoleOption = {
  id: number;
  nombre: AppRole;
  permisosPredeterminados: Permission[];
};

type UserRecord = {
  id: number;
  nombres: string;
  apellidos: string;
  correo: string;
  usuario: string;
  rolId: number;
  role: AppRole;
  estado: 'activo' | 'inactivo';
  cedula: string | null;
  telefono: string | null;
  permisos: Permission[];
};

type UserForm = {
  nombres: string;
  apellidos: string;
  correo: string;
  usuario: string;
  password: string;
  rolId: number;
  estado: 'activo' | 'inactivo';
  cedula: string;
  telefono: string;
  permisos: Permission[];
};

const permissionLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  importar: 'Importar',
  historial: 'Historial',
  resumen_diario: 'Resumen diario',
  reportes_mensual: 'Reportes mensuales',
  usuarios: 'Usuarios',
  parametros: 'Parámetros',
  auditoria: 'Auditoría',
  respaldos: 'Respaldos',
};

const blankForm: UserForm = {
  nombres: '',
  apellidos: '',
  correo: '',
  usuario: '',
  password: '',
  rolId: 0,
  estado: 'activo',
  cedula: '',
  telefono: '',
  permisos: [],
};

function roleLabel(role: AppRole) {
  const labels: Record<AppRole, string> = {
    asistente_rrhh: 'Asistente de RR.HH.',
    jefe_rrhh: 'Jefe de RR.HH.',
    administrador: 'Administrador',
  };
  return labels[role];
}

export function UsersPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<UserForm>(blankForm);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersResponse, rolesResponse] = await Promise.all([
        apiRequest<{ users: UserRecord[] }>('/users'),
        apiRequest<{ roles: RoleOption[] }>('/roles'),
      ]);
      setUsers(usersResponse.users);
      setRoles(rolesResponse.roles);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudieron cargar los usuarios.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('es');
    if (!normalizedQuery) {
      return users;
    }
    return users.filter((user) =>
      `${user.usuario} ${user.nombres} ${user.apellidos} ${user.correo}`
        .toLocaleLowerCase('es')
        .includes(normalizedQuery),
    );
  }, [query, users]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const pageUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);

  const openNewUser = () => {
    const defaultRole = roles.find((role) => role.nombre === 'asistente_rrhh') ?? roles[0];
    setEditingUser(null);
    setForm({
      ...blankForm,
      rolId: defaultRole?.id ?? 0,
      permisos: defaultRole?.permisosPredeterminados ?? [],
    });
    setModalOpen(true);
  };

  const openEditUser = (user: UserRecord) => {
    setEditingUser(user);
    setForm({
      nombres: user.nombres,
      apellidos: user.apellidos,
      correo: user.correo,
      usuario: user.usuario,
      password: '',
      rolId: user.rolId,
      estado: user.estado,
      cedula: user.cedula ?? '',
      telefono: user.telefono ?? '',
      permisos: user.permisos,
    });
    setModalOpen(true);
  };

  const setField = <K extends keyof UserForm>(key: K, value: UserForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleRoleChange = (roleId: number) => {
    const role = roles.find((option) => option.id === roleId);
    setForm((current) => ({
      ...current,
      rolId: roleId,
      permisos: role?.permisosPredeterminados ?? current.permisos,
    }));
  };

  const togglePermission = (module: string, action: keyof Omit<Permission, 'modulo'>, checked: boolean) => {
    setForm((current) => ({
      ...current,
      permisos: current.permisos.map((permission) =>
        permission.modulo === module ? { ...permission, [action]: checked } : permission,
      ),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        cedula: form.cedula || undefined,
        telefono: form.telefono || undefined,
        password: form.password || undefined,
      };
      if (editingUser) {
        await apiRequest(`/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/users', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (user: UserRecord) => {
    const estado = user.estado === 'activo' ? 'inactivo' : 'activo';
    setError('');
    try {
      await apiRequest(`/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      await loadData();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo actualizar el estado.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-6">
        <div className="space-y-1">
          <p className="eyebrow flex items-center gap-2 text-nettplus-primary">
            Administración <span>/</span> <span className="font-medium text-nettplus-muted">Gestión de usuarios</span>
          </p>
          <div className="flex items-center gap-3">
            <h2 className="text-h2 font-bold tracking-[-0.6px] text-nettplus-deep">Gestión de usuarios</h2>
            {!loading ? (
              <span className="rounded-full bg-nettplus-surface-high px-2.5 py-0.5 text-label font-semibold tracking-[0.44px] text-nettplus-primary">
                {users.length} usuario(s)
              </span>
            ) : null}
          </div>
        </div>
        <Button onClick={openNewUser} icon={<Plus className="h-4 w-4" />} className="h-9 bg-nettplus-blue px-3 font-semibold">Nuevo usuario</Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-nettplus-red-container px-4 py-3 text-body text-nettplus-on-red-container">{error}</p>
      ) : null}

      <div className="surface-card space-y-3 p-3">
        <div className="flex items-center justify-between gap-4">
          <h3 className="px-1 text-title font-semibold text-nettplus-deep">Usuarios registrados</h3>
          <label className="relative block w-96">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nettplus-outline" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="field-input pl-10"
              placeholder="Buscar usuario"
              aria-label="Buscar usuario"
            />
          </label>
        </div>

        <div className="overflow-hidden rounded-lg bg-nettplus-surface-low">
          {loading ? (
            <p className="px-5 py-8 text-center text-body text-nettplus-muted">Cargando usuarios...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="px-5 py-8 text-center text-body text-nettplus-muted">No hay usuarios que coincidan con la búsqueda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-body">
                <thead className="bg-nettplus-surface-container text-label font-bold uppercase text-nettplus-muted">
                  <tr>
                    <th className="px-3 py-3">Usuario</th>
                    <th className="px-3 py-3">Nombres</th>
                    <th className="px-3 py-3">Correo</th>
                    <th className="px-3 py-3">Rol</th>
                    <th className="px-3 py-3">Estado</th>
                    <th className="px-3 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pageUsers.map((user) => (
                    <tr key={user.id} className="border-t border-nettplus-border bg-white first:border-t-0">
                      <td className="px-3 py-3 text-body-sm font-semibold tracking-normal text-nettplus-deep">{user.usuario}</td>
                      <td className="px-3 py-3 text-nettplus-ink">{user.nombres} {user.apellidos}</td>
                      <td className="px-3 py-3 text-nettplus-muted">{user.correo}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2 py-px text-label font-semibold tracking-[0.44px] ${roleChipClass(user.role)}`}>
                          {roleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-label font-bold tracking-[0.44px] ${user.estado === 'activo' ? 'bg-nettplus-lime text-nettplus-deep' : 'bg-nettplus-surface-container text-nettplus-muted'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${user.estado === 'activo' ? 'bg-nettplus-deep' : 'bg-nettplus-outline'}`} />
                          {user.estado === 'activo' ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditUser(user)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-body-sm font-medium text-nettplus-primary transition hover:bg-nettplus-surface-container"
                            aria-label={`Editar ${user.usuario}`}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </button>
                          <button
                            onClick={() => void toggleStatus(user)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-body-sm font-medium transition ${user.estado === 'activo' ? 'text-nettplus-muted hover:bg-nettplus-red-container hover:text-nettplus-red' : 'text-nettplus-muted hover:bg-nettplus-surface-container hover:text-nettplus-deep'}`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {user.estado === 'activo' ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {!loading && filteredUsers.length > 0 ? (
          <div className="flex items-center justify-between px-1 pb-1 text-caption text-nettplus-muted">
            <span><span className="font-semibold text-nettplus-ink">{filteredUsers.length}</span> usuario(s)</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-nettplus-surface-container px-2.5 text-body-sm font-medium text-nettplus-muted transition hover:text-nettplus-deep disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Anterior
              </button>
              <span className="inline-flex h-8 items-center rounded-lg bg-nettplus-primary px-3 text-body-sm font-semibold text-white">
                Página {Math.min(page, pageCount)} de {pageCount}
              </span>
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-nettplus-surface-container px-2.5 text-body-sm font-medium text-nettplus-muted transition hover:text-nettplus-deep disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-nettplus-deep/60 p-4 backdrop-blur-sm" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="user-form-title" className="max-h-[92vh] w-full max-w-[896px] overflow-y-auto rounded-xl bg-white shadow-modal">
            <div className="sticky top-0 z-10 bg-nettplus-surface-container">
              <div className="flex items-center justify-between px-8 py-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-nettplus-blue text-white shadow-button">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <h3 id="user-form-title" className="text-h3 font-bold text-nettplus-deep">{editingUser ? 'Editar usuario' : 'Nuevo usuario'}</h3>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  aria-label="Cerrar formulario"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-nettplus-surface-high text-nettplus-deep transition hover:bg-nettplus-border"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="h-1 bg-gradient-to-r from-nettplus-blue via-nettplus-lime to-nettplus-blue" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-8 p-8">
              <div className="space-y-3">
                <h4 className="flex items-center gap-2 border-b border-nettplus-border pb-1 text-title font-bold text-nettplus-deep">
                  <UserRound className="h-4 w-4 text-nettplus-primary" />
                  Datos personales
                </h4>
                <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                  {([
                    ['nombres', 'Nombres', 'text'],
                    ['apellidos', 'Apellidos', 'text'],
                    ['correo', 'Correo', 'email'],
                    ['usuario', 'Usuario', 'text'],
                    ['cedula', 'Cédula (opcional)', 'text'],
                    ['telefono', 'Teléfono (opcional)', 'tel'],
                  ] as const).map(([field, label, type]) => {
                    const required = !['cedula', 'telefono'].includes(field);
                    return (
                      <label key={field} className="block space-y-1">
                        <span className="field-label block">
                          {label}{required ? <span className="text-nettplus-red"> *</span> : null}
                        </span>
                        <input
                          type={type}
                          required={required}
                          maxLength={field === 'correo' ? 150 : 100}
                          value={form[field]}
                          onChange={(event) => setField(field, event.target.value)}
                          className="field-input"
                        />
                      </label>
                    );
                  })}
                  <label className="block space-y-1">
                    <span className="field-label block">
                      Contraseña {editingUser ? <span className="font-normal text-nettplus-muted">(dejar en blanco para mantenerla)</span> : <span className="text-nettplus-red">*</span>}
                    </span>
                    <input
                      type="password"
                      required={!editingUser}
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(event) => setField('password', event.target.value)}
                      className="field-input"
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="field-label block">Estado</span>
                    <label className="flex h-9 cursor-pointer items-center justify-between rounded-lg bg-nettplus-surface-low px-3">
                      <span className="flex items-center gap-2 text-body-sm font-bold text-nettplus-deep">
                        <span className={`h-2.5 w-2.5 rounded-full ${form.estado === 'activo' ? 'bg-nettplus-lime' : 'bg-nettplus-outline'}`} />
                        {form.estado === 'activo' ? 'Activo' : 'Inactivo'}
                      </span>
                      <input
                        type="checkbox"
                        role="switch"
                        className="peer sr-only"
                        checked={form.estado === 'activo'}
                        onChange={(event) => setField('estado', (event.target.checked ? 'activo' : 'inactivo') as UserForm['estado'])}
                        aria-label="Estado"
                      />
                      <span className={`relative h-6 w-11 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-nettplus-blue/40 ${form.estado === 'activo' ? 'bg-nettplus-lime' : 'bg-nettplus-border'}`}>
                        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-nettplus-deep transition ${form.estado === 'activo' ? 'translate-x-5' : ''}`} />
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="field-label mb-2">Rol <span className="text-nettplus-red">*</span></legend>
                <div className="grid grid-cols-3 gap-2">
                  {roles.map((role) => {
                    const selected = form.rolId === role.id;
                    return (
                      <label
                        key={role.id}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border-2 p-3 transition ${selected ? 'border-nettplus-blue bg-nettplus-surface-high shadow-card' : 'border-transparent bg-nettplus-surface-low hover:bg-nettplus-surface-container'}`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="rolId"
                            required
                            value={role.id}
                            checked={selected}
                            onChange={() => handleRoleChange(role.id)}
                            className="sr-only"
                          />
                          <span className={`flex h-4 w-4 items-center justify-center rounded-full ${selected ? 'bg-nettplus-blue' : 'bg-nettplus-border'}`}>
                            {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                          </span>
                          <span className={`text-body-sm ${selected ? 'font-bold text-nettplus-deep' : 'font-semibold text-nettplus-ink'}`}>{roleLabel(role.nombre)}</span>
                        </span>
                        {selected ? <Check className="h-4 w-4 text-nettplus-blue" /> : null}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-title font-bold text-nettplus-deep">
                  <ShieldCheck className="h-4 w-4 text-nettplus-primary" />
                  Permisos por módulo
                </h4>
                <div className="overflow-hidden rounded-xl bg-white shadow-card">
                  <table className="min-w-full">
                    <thead className="bg-nettplus-surface-container text-label font-bold uppercase text-nettplus-muted">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Módulo</th>
                        <th className="px-3 py-2.5">Ver</th>
                        <th className="px-3 py-2.5">Crear</th>
                        <th className="px-3 py-2.5">Editar</th>
                        <th className="px-3 py-2.5">Exportar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {form.permisos.map((permission) => (
                        <tr key={permission.modulo} className="even:bg-nettplus-surface">
                          <td className="px-4 py-2 text-caption font-medium text-nettplus-ink">{permissionLabels[permission.modulo] ?? permission.modulo}</td>
                          {(['ver', 'crear', 'editar', 'exportar'] as const).map((action) => (
                            <td key={action} className="px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={permission[action]}
                                onChange={(event) => togglePermission(permission.modulo, action, event.target.checked)}
                                aria-label={`${permissionLabels[permission.modulo]}: ${action}`}
                                className="h-4 w-4 cursor-pointer rounded accent-nettplus-blue"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {error ? (
                <p role="alert" className="rounded-lg bg-nettplus-red-container px-3 py-2 text-body text-nettplus-on-red-container">{error}</p>
              ) : null}
              <div className="flex justify-end gap-3 border-t border-nettplus-border pt-5">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function roleChipClass(role: AppRole) {
  const classes: Record<AppRole, string> = {
    asistente_rrhh: 'bg-nettplus-border text-nettplus-primary',
    jefe_rrhh: 'bg-[#DEE0FF] text-nettplus-deep',
    administrador: 'bg-nettplus-navy text-white',
  };
  return classes[role];
}
