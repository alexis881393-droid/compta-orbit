"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Key } from "@phosphor-icons/react";
import { LEVELS } from "@/lib/catalog";
import { LOGIN_DOMAIN } from "@/lib/env";
import { dateFr, money, num } from "@/lib/format";
import type { Grade, Profile } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Stat, useToast } from "@/components/ui";
import { createEmployee, resetPassword, updateEmployee } from "./actions";

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const a = new Uint32Array(10);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join("");
}

export function EquipeClient({
  meId,
  profiles,
  grades,
  revenue,
}: {
  meId: string;
  profiles: Profile[];
  grades: Grade[];
  revenue: Record<string, number>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [creating, setCreating] = useState<{ username: string; full_name: string; phone: string; grade_id: string; password: string } | null>(null);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [pwdFor, setPwdFor] = useState<{ p: Profile; password: string } | null>(null);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);

  const gradeOf = (id: string | null) => grades.find((g) => g.id === id);
  const active = profiles.filter((p) => p.active);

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
        phone: editing.phone,
        grade_id: editing.grade_id,
        active: editing.active,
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
        subtitle="Comptes employés, grades et accès. Chaque employé se connecte avec son identifiant et son mot de passe."
        actions={
          <Button
            onClick={() => setCreating({ username: "", full_name: "", phone: "", grade_id: grades[0]?.id ?? "", password: randomPassword() })}
            icon={<Plus size={14} />}
          >
            Ajouter un employé
          </Button>
        }
      />

      <div className="mb-12 grid gap-4 sm:grid-cols-3">
        <Stat label="Employés actifs" value={active.length} accent="gold" />
        <Stat label="Managers et direction" value={active.filter((p) => (gradeOf(p.grade_id)?.level ?? 0) >= 2).length} />
        <Stat label="CA de l'équipe ce mois" value={money(Object.values(revenue).reduce((a, b) => a + b, 0))} />
      </div>

      <h2 className="rule-title mb-6">Effectif</h2>
      {!profiles.length ? (
        <Empty title="Aucun employé" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
          <table className="table-orbit min-w-[880px]">
            <thead>
              <tr>
                <th>Employé</th>
                <th>Identifiant</th>
                <th>Grade</th>
                <th>Accès</th>
                <th>Depuis</th>
                <th className="text-right">CA du mois</th>
                <th>Statut</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => {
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
                          <p className="text-xs text-ash">{p.phone ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-display text-[11px] text-ash">{p.username}</td>
                    <td className="text-bone">{g?.name ?? "—"}</td>
                    <td>
                      <Badge tone={g?.level === 3 ? "gold" : g?.level === 2 ? "silver" : "ash"}>{LEVELS[g?.level ?? 0] ?? "Aucun"}</Badge>
                    </td>
                    <td className="text-ash">{dateFr(p.hired_at)}</td>
                    <td className="text-right font-display text-[12px] text-gold-bright">{money(revenue[p.id] ?? 0)}</td>
                    <td>{p.active ? <Badge tone="jade">Actif</Badge> : <Badge tone="crimson">Désactivé</Badge>}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ ...p })}>
                          Modifier
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setPwdFor({ p, password: randomPassword() })} title="Nouveau mot de passe">
                          <Key size={14} weight="light" />
                        </Button>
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
              {LEVELS[g.level]} · {num(g.commission_pct)} % de commission · fixe {money(g.base_salary)}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ash">Les grades et leurs taux se modifient dans Réglages.</p>

      {/* Création */}
      <Modal open={!!creating} onClose={() => setCreating(null)} title="Nouvel employé">
        {creating && (
          <form onSubmit={submitCreate} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom affiché" className="sm:col-span-2">
              <input className="field" required value={creating.full_name} onChange={(e) => setCreating({ ...creating, full_name: e.target.value })} placeholder="Prénom Nom" />
            </Field>
            <Field label="Identifiant" hint="Minuscules, chiffres, point ou tiret">
              <input
                className="field"
                required
                pattern="[a-z0-9._\-]{3,32}"
                value={creating.username}
                onChange={(e) => setCreating({ ...creating, username: e.target.value.toLowerCase().replace(/\s/g, "") })}
                placeholder="ex. jdoe"
              />
            </Field>
            <Field label="Téléphone">
              <input className="field" value={creating.phone} onChange={(e) => setCreating({ ...creating, phone: e.target.value })} />
            </Field>
            <Field label="Grade">
              <select className="field" required value={creating.grade_id} onChange={(e) => setCreating({ ...creating, grade_id: e.target.value })}>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} · {LEVELS[g.level]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mot de passe" hint="8 caractères minimum">
              <input className="field font-display text-xs" required minLength={8} value={creating.password} onChange={(e) => setCreating({ ...creating, password: e.target.value })} />
            </Field>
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
            <Field label="Nom affiché" className="sm:col-span-2">
              <input className="field" required value={editing.full_name} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} />
            </Field>
            <Field label="Téléphone">
              <input className="field" value={editing.phone ?? ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
            </Field>
            <Field label="Grade">
              <select className="field" value={editing.grade_id ?? ""} onChange={(e) => setEditing({ ...editing, grade_id: e.target.value || null })}>
                <option value="">Aucun (pas d&apos;accès)</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} · {LEVELS[g.level]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Statut" className="sm:col-span-2" hint="Un compte désactivé ne peut plus se connecter. Son historique est conservé.">
              <select className="field" value={editing.active ? "1" : "0"} onChange={(e) => setEditing({ ...editing, active: e.target.value === "1" })}>
                <option value="1">Actif</option>
                <option value="0">Désactivé</option>
              </select>
            </Field>
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Fermer</Button>
              <Button type="submit" disabled={pending}>Enregistrer</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Mot de passe */}
      <Modal open={!!pwdFor} onClose={() => setPwdFor(null)} title="Nouveau mot de passe">
        {pwdFor && (
          <form onSubmit={submitPwd} className="space-y-5">
            <p className="text-sm text-ash">Pour {pwdFor.p.full_name}. L&apos;ancien mot de passe ne fonctionnera plus.</p>
            <Field label="Mot de passe">
              <input className="field font-display text-xs" minLength={8} required value={pwdFor.password} onChange={(e) => setPwdFor({ ...pwdFor, password: e.target.value })} />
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
                <span className="text-ash">Identifiant · </span>
                <span className="text-gold-bright">{created.username}</span>
              </p>
              <p>
                <span className="text-ash">Mot de passe · </span>
                <span className="text-gold-bright">{created.password}</span>
              </p>
            </div>
            <p className="text-xs text-ash">Email technique : {created.username}@{LOGIN_DOMAIN}</p>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  navigator.clipboard?.writeText(`Identifiant : ${created.username}\nMot de passe : ${created.password}`);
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
