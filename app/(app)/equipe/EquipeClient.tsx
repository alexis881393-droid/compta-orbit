"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Key, LockSimple, LockSimpleOpen, UserPlus } from "@phosphor-icons/react";
import { pageCount } from "@/lib/permissions";
import { dateFr, money, num } from "@/lib/format";
import type { Grade, Profile } from "@/lib/types";
import { bracketOf, weeklySalary } from "@/lib/payroll";
import { Badge, Button, Empty, Field, Modal, PageHeader, Stat, useToast } from "@/components/ui";
import { activateEmployee, createEmployee, rejectSignup, resetPassword, setAccess, updateEmployee } from "./actions";

export function EquipeClient({
  meId,
  meIsAdmin,
  rights,
  profiles,
  grades,
  revenue,
}: {
  meId: string;
  meIsAdmin: boolean;
  rights: { create: boolean; edit: boolean; pwd: boolean; access: boolean };
  profiles: Profile[];
  grades: Grade[];
  revenue: Record<string, number>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [creating, setCreating] = useState<{ username: string; full_name: string; grade_id: string; password: string; social_score: number } | null>(null);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [pwdFor, setPwdFor] = useState<{ p: Profile; password: string } | null>(null);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);
  const [activating, setActivating] = useState<{ p: Profile; grade_id: string; social_score: number } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "cut" | "restore" | "reject"; p: Profile } | null>(null);

  const gradeOf = (id: string | null) => grades.find((g) => g.id === id);
  // Le grade Admin ne peut être donné que par un admin
  const assignable = grades.filter((g) => meIsAdmin || !g.is_admin);
  const locked = (p: Profile) => !meIsAdmin && !!gradeOf(p.grade_id)?.is_admin;
  const active = profiles.filter((p) => p.active);
  // Inscrit lui-même et jamais activé : ni accès ni grade
  const isPending = (p: Profile) => !p.active && !p.grade_id;
  const waiting = profiles.filter(isPending);
  const staff = profiles.filter((p) => !isPending(p));

  function submitActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!activating) return;
    start(async () => {
      const r = await activateEmployee({ id: activating.p.id, grade_id: activating.grade_id, social_score: activating.social_score });
      if (!r.ok) return toast(r.error, "err");
      toast(`Accès ouvert pour ${activating.p.full_name}`);
      setActivating(null);
      router.refresh();
    });
  }

  function runConfirm() {
    if (!confirm) return;
    const { kind, p } = confirm;
    start(async () => {
      const r = kind === "reject" ? await rejectSignup(p.id) : await setAccess(p.id, kind === "restore");
      if (!r.ok) return toast(r.error, "err");
      toast(kind === "reject" ? "Inscription refusée" : kind === "cut" ? `Accès coupé pour ${p.full_name}` : `Accès rétabli pour ${p.full_name}`);
      setConfirm(null);
      router.refresh();
    });
  }

  function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!creating) return;
    start(async () => {
      const r = await createEmployee(creating);
      if (!r.ok) return toast(r.error, "err");
      setCreated({ username: creating.username.trim().toLowerCase(), password: creating.password });
      setCreating(null);
      router.refresh();
    });
  }

  function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    start(async () => {
      const r = await updateEmployee({
        id: editing.id,
        full_name: editing.full_name,
        grade_id: editing.grade_id,
        social_score: editing.social_score,
      });
      if (!r.ok) return toast(r.error, "err");
      toast("Fiche employé enregistrée");
      setEditing(null);
      router.refresh();
    });
  }

  function submitPwd(e: React.FormEvent) {
    e.preventDefault();
    if (!pwdFor) return;
    start(async () => {
      const r = await resetPassword(pwdFor.p.id, pwdFor.password);
      if (!r.ok) return toast(r.error, "err");
      setCreated({ username: pwdFor.p.username, password: pwdFor.password });
      setPwdFor(null);
    });
  }

  return (
    <>
      <PageHeader
        title="Équipe"
        subtitle="Comptes employés, grades et accès. Chaque employé se connecte avec son pseudo et son mot de passe. Aucun email."
        actions={
          rights.create ? (
            <Button
              onClick={() => setCreating({ username: "", full_name: "", grade_id: (assignable.find((g) => !g.is_admin) ?? assignable[0])?.id ?? "", password: "", social_score: 0 })}
              icon={<Plus size={14} />}
            >
              Ajouter un employé
            </Button>
          ) : undefined
        }
      />

      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        <Stat label="Employés actifs" value={active.length} accent="gold" />
        <Stat label="Grades" value={grades.length} />
        <Stat label="CA de l'équipe ce mois" value={money(Object.values(revenue).reduce((a, b) => a + b, 0))} />
      </div>

      {rights.access && waiting.length > 0 && (
        <section className="mb-14">
          <h2 className="rule-title mb-6">Comptes à activer</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {waiting.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-gold/40 bg-gold/[0.05] p-4">
                <span className="grid size-10 place-items-center rounded-full border border-gold/50 text-gold">
                  <UserPlus size={18} weight="light" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-bone">{p.full_name}</p>
                  <p className="text-xs text-ash">
                    <span className="font-display text-[11px]">{p.username}</span> · inscrit le {dateFr(p.created_at)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: "reject", p })}>
                    Refuser
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setActivating({ p, grade_id: (assignable.find((g) => !g.is_admin) ?? assignable[0])?.id ?? "", social_score: 0 })}
                  >
                    Activer
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="rule-title mb-6">Effectif</h2>
      {!staff.length ? (
        <Empty title="Aucun employé" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[880px]">
            <thead>
              <tr>
                <th>Employé</th>
                <th>Pseudo</th>
                <th>Grade</th>
                <th>Accès</th>
                <th className="text-right">Score social</th>
                <th>Depuis</th>
                <th className="text-right">CA de la semaine</th>
                <th>Statut</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((p) => {
                const g = gradeOf(p.grade_id);
                return (
                  <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full border border-gold/40 font-display text-[10px] text-gold">
                          {p.full_name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-bone">
                            {p.full_name} {p.id === meId && <span className="text-xs text-ash">(vous)</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="font-display text-[11px] text-ash">{p.username}</td>
                    <td className="text-bone">{g?.name ?? "—"}</td>
                    <td>
                      {g?.is_admin ? (
                        <Badge tone="crimson">Admin</Badge>
                      ) : g ? (
                        <Badge tone="ash">{pageCount(g.permissions)} page{pageCount(g.permissions) > 1 ? "s" : ""}</Badge>
                      ) : (
                        <Badge tone="crimson">Aucun</Badge>
                      )}
                    </td>
                    <td className="text-right">
                      {g?.is_admin ? (
                        <p className="text-[11px] text-ash">Sans salaire ni prime</p>
                      ) : (
                        <>
                          <p className="font-display text-[12px] text-bone">{num(p.social_score)} SC</p>
                          <p className="text-[11px] text-ash">
                            {money(weeklySalary(p.social_score))}/sem · prime {num(bracketOf(p.social_score).primePct)} %
                          </p>
                        </>
                      )}
                    </td>
                    <td className="text-ash">{dateFr(p.hired_at)}</td>
                    <td className="text-right font-display text-[12px] text-gold-bright">{money(revenue[p.id] ?? 0)}</td>
                    <td>{p.active ? <Badge tone="jade">Actif</Badge> : <Badge tone="crimson">Accès coupé</Badge>}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {rights.edit && (
                          <Button size="sm" variant="ghost" disabled={locked(p)} title={locked(p) ? "Compte admin : modifiable par un admin uniquement" : undefined} onClick={() => setEditing({ ...p })}>
                            Modifier
                          </Button>
                        )}
                        {rights.access && p.id !== meId && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={locked(p)}
                            onClick={() => setConfirm({ kind: p.active ? "cut" : "restore", p })}
                            title={locked(p) ? "Compte admin : modifiable par un admin uniquement" : p.active ? "Couper l'accès" : "Rétablir l'accès"}
                          >
                            {p.active ? <LockSimple size={14} weight="light" /> : <LockSimpleOpen size={14} weight="light" />}
                          </Button>
                        )}
                        {rights.pwd && (
                          <Button size="sm" variant="ghost" disabled={locked(p)} onClick={() => setPwdFor({ p, password: "" })} title={locked(p) ? "Compte admin : modifiable par un admin uniquement" : "Nouveau mot de passe"}>
                            <Key size={14} weight="light" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="rule-title mb-6 mt-14">Grades</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {grades.map((g) => (
          <div key={g.id} className="rounded-2xl border border-line bg-coal/60 p-4">
            <div className="flex items-center justify-between">
              <p className="font-display text-[12px] tracking-[0.16em] text-gold-bright uppercase">{g.name}</p>
              <span className="text-xs text-ash">{profiles.filter((p) => p.grade_id === g.id && p.active).length}</span>
            </div>
            <p className="mt-2 text-xs text-ash">
              {g.is_admin ? "Tous les droits · sans salaire ni prime" : `${pageCount(g.permissions)} page${pageCount(g.permissions) > 1 ? "s" : ""} accessible${pageCount(g.permissions) > 1 ? "s" : ""}`}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ash">Les grades définissent les accès et se créent dans Réglages. Le salaire et la prime dépendent du score social ; les admins n&apos;en ont pas.</p>

      {/* Création */}
      <Modal open={!!creating} onClose={() => setCreating(null)} title="Nouvel employé">
        {creating && (
          <form onSubmit={submitCreate} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom RP" className="sm:col-span-2">
              <input className="field" required value={creating.full_name} onChange={(e) => setCreating({ ...creating, full_name: e.target.value })} placeholder="Prénom Nom en RP" />
            </Field>
            <Field label="Pseudo (connexion)" hint="Minuscules, chiffres, point ou tiret">
              <input
                className="field"
                required
                pattern="[a-z0-9._\-]{2,32}"
                value={creating.username}
                onChange={(e) => setCreating({ ...creating, username: e.target.value.toLowerCase().replace(/\s/g, "") })}
                placeholder="ex. jdoe"
              />
            </Field>
            <Field label="Grade">
              <select className="field" required value={creating.grade_id} onChange={(e) => setCreating({ ...creating, grade_id: e.target.value })}>
                {!assignable.length && <option value="">Créez d&apos;abord un grade dans Réglages</option>}
                {assignable.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mot de passe" hint="Ce que vous voulez">
              <input className="field font-display text-xs" required value={creating.password} onChange={(e) => setCreating({ ...creating, password: e.target.value })} />
            </Field>
            <ScoreField value={creating.social_score} onChange={(social_score) => setCreating({ ...creating, social_score })} />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setCreating(null)}>Fermer</Button>
              <Button type="submit" disabled={pending}>{pending ? "Création…" : "Créer le compte"}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Édition */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Modifier l'employé">
        {editing && (
          <form onSubmit={submitEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom RP" className="sm:col-span-2">
              <input className="field" required value={editing.full_name} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} />
            </Field>
            <Field label="Grade">
              <select className="field" value={editing.grade_id ?? ""} onChange={(e) => setEditing({ ...editing, grade_id: e.target.value || null })}>
                <option value="">Aucun (pas d&apos;accès)</option>
                {assignable.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <ScoreField value={editing.social_score} onChange={(social_score) => setEditing({ ...editing, social_score })} />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Fermer</Button>
              <Button type="submit" disabled={pending}>Enregistrer</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Activation d'un compte inscrit */}
      <Modal open={!!activating} onClose={() => setActivating(null)} title="Activer le compte">
        {activating && (
          <form onSubmit={submitActivate} className="grid gap-4 sm:grid-cols-2">
            <p className="text-sm text-ash sm:col-span-2">
              {activating.p.full_name} (<span className="font-display text-[11px]">{activating.p.username}</span>) pourra se connecter dès l&apos;activation, avec les droits du grade choisi.
            </p>
            <Field label="Grade">
              <select className="field" required value={activating.grade_id} onChange={(e) => setActivating({ ...activating, grade_id: e.target.value })}>
                {!assignable.length && <option value="">Créez d&apos;abord un grade dans Réglages</option>}
                {assignable.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <ScoreField value={activating.social_score} onChange={(social_score) => setActivating({ ...activating, social_score })} />
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setActivating(null)}>Fermer</Button>
              <Button type="submit" disabled={pending || !activating.grade_id}>{pending ? "Activation…" : "Activer le compte"}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirmation : couper, rétablir, refuser */}
      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === "cut" ? "Couper l'accès" : confirm?.kind === "restore" ? "Rétablir l'accès" : "Refuser l'inscription"}
      >
        {confirm && (
          <div className="space-y-5">
            <p className="text-sm text-ash">
              {confirm.kind === "cut"
                ? `${confirm.p.full_name} sera déconnecté immédiatement et ne pourra plus se connecter. Son historique (ventes, salaires) est conservé.`
                : confirm.kind === "restore"
                  ? `${confirm.p.full_name} pourra de nouveau se connecter avec son grade actuel.`
                  : `Le compte de ${confirm.p.full_name} (${confirm.p.username}) sera supprimé. Le pseudo redeviendra libre.`}
            </p>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setConfirm(null)}>Fermer</Button>
              <Button onClick={runConfirm} disabled={pending}>
                {confirm.kind === "cut" ? "Couper l'accès" : confirm.kind === "restore" ? "Rétablir l'accès" : "Refuser et supprimer"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Mot de passe */}
      <Modal open={!!pwdFor} onClose={() => setPwdFor(null)} title="Nouveau mot de passe">
        {pwdFor && (
          <form onSubmit={submitPwd} className="space-y-5">
            <p className="text-sm text-ash">Pour {pwdFor.p.full_name}. L&apos;ancien mot de passe ne fonctionnera plus.</p>
            <Field label="Mot de passe">
              <input className="field font-display text-xs" required value={pwdFor.password} onChange={(e) => setPwdFor({ ...pwdFor, password: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setPwdFor(null)}>Fermer</Button>
              <Button type="submit" disabled={pending}>Changer le mot de passe</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Identifiants à transmettre */}
      <Modal open={!!created} onClose={() => setCreated(null)} title="Identifiants de connexion">
        {created && (
          <div className="space-y-5">
            <p className="text-sm text-ash">Transmettez ces identifiants à l&apos;employé. Le mot de passe ne sera plus affiché.</p>
            <div className="frame space-y-3 bg-ink/60 p-5 font-display text-sm">
              <p>
                <span className="text-ash">Pseudo · </span>
                <span className="text-gold-bright">{created.username}</span>
              </p>
              <p>
                <span className="text-ash">Mot de passe · </span>
                <span className="text-gold-bright">{created.password}</span>
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  navigator.clipboard?.writeText(`Pseudo : ${created.username}\nMot de passe : ${created.password}`);
                  toast("Identifiants copiés");
                }}
              >
                Copier
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function ScoreField({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const b = bracketOf(value);
  return (
    <Field label="Score social (SC)" hint={`${b.label} · ${money(weeklySalary(value))} / semaine · prime ${num(b.primePct)} %`}>
      <input type="number" min={0} step={1} className="field" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
    </Field>
  );
}
