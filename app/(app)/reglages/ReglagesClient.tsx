"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash } from "@phosphor-icons/react";
import { deleteGrade as deleteGradeAction, deleteProduct as deleteProductAction, patchProduct, saveGrade as saveGradeAction, saveProduct as saveProductAction, saveTier as saveTierAction } from "./actions";
import { CATEGORIES, RESERVABLE, categoryLabel } from "@/lib/catalog";
import { money, num } from "@/lib/format";
import type { Category, Grade, MemberTier, Pricing, Product } from "@/lib/types";
import { Badge, Button, Empty, Field, Modal, PageHeader, Segmented, cx, useToast, useConfirm } from "@/components/ui";
import { ProductMedia } from "@/components/product/ProductMedia";
import { MemberCardVisual } from "@/components/product/MemberCardVisual";
import { GradeMatrix } from "./GradeMatrix";

type Tab = "carte" | "grades" | "cartes";

const PRICING: Record<Pricing, string> = { unit: "À l'unité", minute: "À la minute", devis: "Sur devis" };

const blankProduct = (): Omit<Product, "id"> & { id?: string } => ({
  name: "",
  category: "cocktail",
  description: "",
  price: 0,
  pricing: "unit",
  min_qty: 1,
  is_bar: true,
  badges: [],
  image_url: "",
  active: true,
  sort: 100,
});

const TAB_LABELS: { value: Tab; label: string }[] = [
  { value: "carte", label: "Carte & prix" },
  { value: "grades", label: "Grades" },
  { value: "cartes", label: "Cartes membres" },
];

export function ReglagesClient({ products, grades, tiers, tabs }: { products: Product[]; grades: Grade[]; tiers: MemberTier[]; tabs: Tab[] }) {
  const router = useRouter();
  const toast = useToast();
  const ask = useConfirm();
  const [tab, setTab] = useState<Tab | undefined>(tabs[0]);
  const [product, setProduct] = useState<ReturnType<typeof blankProduct> | null>(null);
  const [grade, setGrade] = useState<(Omit<Grade, "id"> & { id?: string }) | null>(null);
  const [tier, setTier] = useState<MemberTier | null>(null);
  const reservables = products.filter((p) => RESERVABLE.includes(p.category) && p.pricing !== "devis");
  const [busy, setBusy] = useState(false);
  const [prices, setPrices] = useState<Record<string, string>>({});

  const done = (msg: string) => {
    toast(msg);
    router.refresh();
  };

  /* ----- Produits ----- */
  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    const { id, ...p } = product;
    const r = await saveProductAction(id, p);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    setProduct(null);
    done(id ? "Produit modifié" : "Produit ajouté");
  }

  async function quickPrice(p: Product) {
    const v = Number(prices[p.id]);
    if (Number.isNaN(v) || v < 0) return toast("Prix invalide", "err");
    const r = await patchProduct(p.id, { price: v });
    if (!r.ok) return toast(r.error, "err");
    setPrices((s) => {
      const n = { ...s };
      delete n[p.id];
      return n;
    });
    done(`${p.name} : ${money(v)}`);
  }

  async function toggleProduct(p: Product) {
    const r = await patchProduct(p.id, { active: !p.active });
    if (!r.ok) return toast(r.error, "err");
    done(p.active ? `${p.name} retiré de la carte` : `${p.name} remis à la carte`);
  }

  async function deleteProduct(id: string, name: string) {
    if (!(await ask(`Supprimer définitivement « ${name} » ? L'historique des ventes est conservé.`, { title: "Supprimer le produit", confirmLabel: "Supprimer", danger: true }))) return;
    const r = await deleteProductAction(id);
    if (!r.ok) return toast(r.error, "err");
    setProduct(null);
    done("Produit supprimé");
  }

  /* ----- Grades ----- */
  async function saveGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!grade) return;
    setBusy(true);
    const { id, ...g } = grade;
    const r = await saveGradeAction(id, g);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    setGrade(null);
    done(id ? "Grade modifié" : "Grade ajouté");
  }

  async function deleteGrade(id: string, name: string) {
    if (!(await ask(`Supprimer le grade « ${name} » ? Les employés concernés n'auront plus d'accès tant qu'un autre grade ne leur est pas attribué.`, { title: "Supprimer le grade", confirmLabel: "Supprimer", danger: true }))) return;
    const r = await deleteGradeAction(id);
    if (!r.ok) return toast(r.error, "err");
    setGrade(null);
    done("Grade supprimé");
  }

  /* ----- Cartes membres ----- */
  async function saveTier(e: React.FormEvent) {
    e.preventDefault();
    if (!tier) return;
    setBusy(true);
    const r = await saveTierAction(tier);
    setBusy(false);
    if (!r.ok) return toast(r.error, "err");
    setTier(null);
    done(`Carte ${tier.label} mise à jour`);
  }

  return (
    <>
      <PageHeader title="Réglages" subtitle="Prix de la carte, grades des employés et conditions des cartes de membre." />
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        {tab && (
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={TAB_LABELS.filter((o) => tabs.includes(o.value))}
          />
        )}
        {tab === "carte" && (
          <Button onClick={() => setProduct(blankProduct())} icon={<Plus size={14} />}>Ajouter un produit</Button>
        )}
        {tab === "grades" && (
          <Button onClick={() => setGrade({ name: "", level: 1, commission_pct: 0, base_salary: 0, sort: (grades.at(-1)?.sort ?? 0) + 10 })} icon={<Plus size={14} />}>
            Ajouter un grade
          </Button>
        )}
      </div>

      {!tab && <Empty title="Aucun réglage accessible">Votre grade ne donne accès à aucune section des réglages.</Empty>}

      {tab === "carte" && (
        <>
          {CATEGORIES.map((c) => {
            const list = products.filter((p) => p.category === c.key);
            if (!list.length) return null;
            return (
              <section key={c.key} className="mb-12">
                <h2 className="rule-title mb-5">{c.label}</h2>
                <div className="overflow-x-auto rounded-2xl border border-line/70 bg-coal/50">
                  <table className="table-orbit min-w-[820px]">
                    <tbody>
                      {list.map((p) => {
                        const dirty = prices[p.id] !== undefined && Number(prices[p.id]) !== Number(p.price);
                        return (
                          <tr key={p.id} className={p.active ? "" : "opacity-45"}>
                            <td className="w-14">
                              <ProductMedia product={p} size={44} />
                            </td>
                            <td>
                              <p className="font-display text-[12px] tracking-[0.12em] text-gold-bright uppercase">{p.name}</p>
                              <p className="mt-0.5 max-w-[46ch] truncate text-xs text-ash">{p.description}</p>
                            </td>
                            <td className="text-xs text-ash">
                              {PRICING[p.pricing]}
                              {p.min_qty > 1 && ` · min. ${p.min_qty}`}
                            </td>
                            <td className="w-[220px]">
                              {p.pricing === "devis" ? (
                                <span className="text-sm text-ash">Prix saisi à la vente</span>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    min={0}
                                    className="field !w-28 !py-1.5 text-right"
                                    value={prices[p.id] ?? String(p.price)}
                                    onChange={(e) => setPrices({ ...prices, [p.id]: e.target.value })}
                                    onKeyDown={(e) => e.key === "Enter" && dirty && quickPrice(p)}
                                    aria-label={`Prix de ${p.name}`}
                                  />
                                  <span className="text-xs text-ash">N${p.pricing === "minute" ? "/min" : ""}</span>
                                  {dirty && (
                                    <Button size="sm" onClick={() => quickPrice(p)}>
                                      OK
                                    </Button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>{p.is_bar && <Badge tone="ash">Remise membre</Badge>}</td>
                            <td className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button size="sm" variant="ghost" onClick={() => toggleProduct(p)}>
                                  {p.active ? "Retirer" : "Remettre"}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setProduct({ ...p, description: p.description ?? "", image_url: p.image_url ?? "" })}>
                                  Modifier
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </>
      )}

      {tab === "grades" && (
        <>
          {!grades.length ? (
            <p className="text-sm text-ash">Aucun grade.</p>
          ) : (
            <GradeMatrix grades={grades} onEdit={(g) => setGrade({ ...g })} />
          )}
          <p className="mt-4 text-xs text-ash">
            Cochez ce que chaque grade peut voir et faire : chaque case est enregistrée tout de suite. Le grade <span className="text-crimson">Admin</span> a toujours tous les droits, n&apos;a ni salaire ni prime, et seul un admin peut le donner ou le retirer. Cliquez sur le nom d&apos;un grade pour le renommer ou le supprimer.
          </p>
        </>
      )}

      {tab === "cartes" && (
        <div className="grid gap-8 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.tier}>
              <MemberCardVisual tier={t.tier} label={t.label} />
              <dl className="mt-5 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-ash">Prix mensuel</dt><dd className="text-bone">{money(t.price)}</dd></div>
                <div className="flex justify-between"><dt className="text-ash">Score social min.</dt><dd className="text-bone">{num(t.min_score)} SC</dd></div>
                <div className="flex justify-between"><dt className="text-ash">Remise au bar</dt><dd className="text-bone">{num(t.bar_discount_pct)} %</dd></div>
                <div className="flex justify-between"><dt className="text-ash">Places</dt><dd className="text-bone">{t.places ?? "Illimité"}</dd></div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ash">Compris / mois</dt>
                  <dd className="text-right text-bone">
                    {(t.included ?? []).length
                      ? (t.included ?? []).map((i) => {
                          const p = reservables.find((x) => x.id === i.product_id);
                          return p ? `${p.name} ${p.pricing === "minute" ? `${i.qty} min` : `×${i.qty}`}` : null;
                        }).filter(Boolean).join(", ")
                      : "—"}
                  </dd>
                </div>
              </dl>
              <Button size="sm" variant="outline" className="mt-4" onClick={() => setTier({ ...t })}>Modifier</Button>
            </div>
          ))}
        </div>
      )}

      {/* Modale produit */}
      <Modal open={!!product} onClose={() => setProduct(null)} title={product?.id ? "Modifier le produit" : "Nouveau produit"} wide>
        {product && (
          <form onSubmit={saveProduct} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom">
              <input className="field" required value={product.name} onChange={(e) => setProduct({ ...product, name: e.target.value })} />
            </Field>
            <Field label="Catégorie">
              <select className="field" value={product.category} onChange={(e) => setProduct({ ...product, category: e.target.value as Category })}>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <input className="field" value={product.description ?? ""} onChange={(e) => setProduct({ ...product, description: e.target.value })} placeholder="Gin · liqueur de mûre · citron" />
            </Field>
            <Field label="Tarification">
              <select className="field" value={product.pricing} onChange={(e) => setProduct({ ...product, pricing: e.target.value as Pricing })}>
                {(Object.keys(PRICING) as Pricing[]).map((k) => (
                  <option key={k} value={k}>{PRICING[k]}</option>
                ))}
              </select>
            </Field>
            <Field label={product.pricing === "minute" ? "Prix par minute (N$)" : "Prix (N$)"}>
              <input type="number" min={0} className="field" disabled={product.pricing === "devis"} value={product.price} onChange={(e) => setProduct({ ...product, price: Number(e.target.value) || 0 })} />
            </Field>
            <Field label={product.pricing === "minute" ? "Minutes minimum" : "Quantité minimum"}>
              <input type="number" min={1} className="field" value={product.min_qty} onChange={(e) => setProduct({ ...product, min_qty: Math.max(1, Number(e.target.value) || 1) })} />
            </Field>
            <Field label="Ordre d'affichage">
              <input type="number" className="field" value={product.sort} onChange={(e) => setProduct({ ...product, sort: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Badges" hint="Séparés par des virgules : Sans alcool, Kasher, Signature Cerberus">
              <input
                className="field"
                value={product.badges.join(", ")}
                onChange={(e) => setProduct({ ...product, badges: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              />
            </Field>
            <Field label="Image" hint="Chemin /products/xxx.jpg ou URL https://">
              <input className="field" value={product.image_url ?? ""} onChange={(e) => setProduct({ ...product, image_url: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-bone sm:col-span-2">
              <input type="checkbox" className="size-4 accent-[#d9c07f]" checked={product.is_bar} onChange={(e) => setProduct({ ...product, is_bar: e.target.checked })} />
              Boisson du bar : la remise des cartes membres s&apos;applique
            </label>
            <div className={cx("flex gap-3 sm:col-span-2", product.id ? "justify-between" : "justify-end")}>
              {product.id && (
                <Button type="button" variant="ghost" className="hover:!text-crimson" onClick={() => deleteProduct(product.id!, product.name)} icon={<Trash size={13} />}>
                  Supprimer
                </Button>
              )}
              <div className="flex gap-3">
                <Button type="button" variant="ghost" onClick={() => setProduct(null)}>Fermer</Button>
                <Button type="submit" disabled={busy}>{product.id ? "Enregistrer" : "Ajouter"}</Button>
              </div>
            </div>
            {product.id && <p className="text-xs text-ash sm:col-span-2">Catégorie actuelle : {categoryLabel(product.category)}</p>}
          </form>
        )}
      </Modal>

      {/* Modale grade */}
      <Modal open={!!grade} onClose={() => setGrade(null)} title={grade?.id ? "Modifier le grade" : "Nouveau grade"}>
        {grade && (
          <form onSubmit={saveGrade} className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom" className="sm:col-span-2">
              <input className="field" required value={grade.name} onChange={(e) => setGrade({ ...grade, name: e.target.value })} />
            </Field>
            <Field label="Ordre (hiérarchie)">
              <input type="number" className="field" value={grade.sort} onChange={(e) => setGrade({ ...grade, sort: Number(e.target.value) || 0 })} />
            </Field>
            <div className={cx("flex gap-3 sm:col-span-2", grade.id && !grade.is_admin ? "justify-between" : "justify-end")}>
              {grade.id && !grade.is_admin && (
                <Button type="button" variant="ghost" className="hover:!text-crimson" onClick={() => deleteGrade(grade.id!, grade.name)}>
                  Supprimer
                </Button>
              )}
              <div className="flex gap-3">
                <Button type="button" variant="ghost" onClick={() => setGrade(null)}>Fermer</Button>
                <Button type="submit" disabled={busy}>Enregistrer</Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Modale carte membre */}
      <Modal open={!!tier} onClose={() => setTier(null)} title={`Carte ${tier?.label ?? ""}`}>
        {tier && (
          <form onSubmit={saveTier} className="grid gap-4 sm:grid-cols-2">
            <Field label="Prix mensuel (N$)">
              <input type="number" min={0} className="field" value={tier.price} onChange={(e) => setTier({ ...tier, price: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Score social min. (SC)">
              <input type="number" min={0} className="field" value={tier.min_score} onChange={(e) => setTier({ ...tier, min_score: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Remise au bar (%)">
              <input type="number" min={0} max={100} className="field" value={tier.bar_discount_pct} onChange={(e) => setTier({ ...tier, bar_discount_pct: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Places" hint="Vide = illimité">
              <input type="number" min={1} className="field" value={tier.places ?? ""} onChange={(e) => setTier({ ...tier, places: e.target.value ? Number(e.target.value) : null })} />
            </Field>
            <Field label="Accès" className="sm:col-span-2">
              <input className="field" value={tier.access} onChange={(e) => setTier({ ...tier, access: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <span className="label">Réservations comprises chaque mois</span>
              <p className="mb-3 text-xs text-ash">Le membre les réserve gratuitement depuis la tablette publique. Salle à la minute : quantité en minutes.</p>
              <div className="space-y-2">
                {(tier.included ?? []).map((i, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      className="field flex-1"
                      value={i.product_id}
                      onChange={(e) => setTier({ ...tier, included: (tier.included ?? []).map((x, k) => (k === idx ? { ...x, product_id: e.target.value } : x)) })}
                    >
                      {reservables.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      className="field w-28"
                      value={i.qty}
                      onChange={(e) => setTier({ ...tier, included: (tier.included ?? []).map((x, k) => (k === idx ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)) })}
                    />
                    <span className="w-10 text-xs text-ash">{reservables.find((p) => p.id === i.product_id)?.pricing === "minute" ? "min" : "fois"}</span>
                    <button
                      type="button"
                      className="rounded-full p-2 text-ash hover:text-crimson"
                      aria-label="Retirer"
                      onClick={() => setTier({ ...tier, included: (tier.included ?? []).filter((_, k) => k !== idx) })}
                    >
                      <Trash size={15} weight="light" />
                    </button>
                  </div>
                ))}
                {reservables.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    icon={<Plus size={12} />}
                    onClick={() => setTier({ ...tier, included: [...(tier.included ?? []), { product_id: reservables[0].id, qty: 1 }] })}
                  >
                    Ajouter
                  </Button>
                )}
              </div>
            </div>
            <Field label="Avantages" hint="Un avantage par ligne, affiché sur la tablette publique" className="sm:col-span-2">
              <textarea
                className="field min-h-32"
                value={tier.perks.join("\n")}
                onChange={(e) => setTier({ ...tier, perks: e.target.value.split("\n") })}
                onBlur={() => setTier({ ...tier, perks: tier.perks.map((s) => s.trim()).filter(Boolean) })}
              />
            </Field>
            <div className="flex justify-end gap-3 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setTier(null)}>Fermer</Button>
              <Button type="submit" disabled={busy}>Enregistrer</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
