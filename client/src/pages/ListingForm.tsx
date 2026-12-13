import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LocateFixed, X } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { PageHead } from "../components/Layout";
import { Alert, Spinner } from "../components/ui";
import { ROOM_TYPES, type Listing } from "../types";

const AMENITIES = [
  "Wi-Fi",
  "Attached bath",
  "Hot water",
  "Kitchen access",
  "Parking",
  "Laundry",
  "Furnished",
  "Balcony",
  "Study desk",
  "Water tank",
  "CCTV",
  "Rooftop",
];
const EMPTY = {
  title: "",
  description: "",
  rent: "",
  deposit: "",
  area: "",
  city: "Kathmandu",
  address: "",
  lat: "",
  lng: "",
  roomType: "single",
  beds: "1",
  amenities: [] as string[],
  availableFrom: "",
};
type Form = typeof EMPTY;

export default function ListingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState<Form>(EMPTY);
  const [photos, setPhotos] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<Listing["status"]>("draft");
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    api<{ listing: Listing }>(`/listings/${id}`)
      .then(({ listing: l }) => {
        setForm({
          ...EMPTY,
          ...Object.fromEntries(
            Object.keys(EMPTY).map((k) => [
              k,
              (l as unknown as Record<string, unknown>)[k] ??
                (EMPTY as Record<string, unknown>)[k],
            ]),
          ),
          rent: String(l.rent),
          deposit: String(l.deposit),
          beds: String(l.beds),
          lat: l.lat != null ? String(l.lat) : "",
          lng: l.lng != null ? String(l.lng) : "",
          availableFrom: l.availableFrom?.slice(0, 10) || "",
        } as Form);
        setPhotos(l.photos);
        setStatus(l.status);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const set =
    (k: keyof Form) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleAmenity = (a: string) =>
    setForm((f) => ({
      ...f,
      amenities: f.amenities.includes(a)
        ? f.amenities.filter((x) => x !== a)
        : [...f.amenities, a],
    }));
  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) =>
        setForm((f) => ({
          ...f,
          lat: p.coords.latitude.toFixed(5),
          lng: p.coords.longitude.toFixed(5),
        })),
      () =>
        setError("Could not read your location; enter coordinates manually."),
    );

  const save = async (publish: boolean) => {
    setBusy(true);
    setError("");
    try {
      const body = {
        ...form,
        rent: Number(form.rent),
        deposit: Number(form.deposit || form.rent),
        beds: Number(form.beds),
        lat: form.lat === "" ? undefined : Number(form.lat),
        lng: form.lng === "" ? undefined : Number(form.lng),
        availableFrom: form.availableFrom || undefined,
        ...(status !== "hidden" && { status: publish ? "published" : "draft" }),
      };
      const { listing } = id
        ? await api<{ listing: Listing }>(`/listings/${id}`, {
            method: "PATCH",
            body,
          })
        : await api<{ listing: Listing }>("/listings", {
            method: "POST",
            body,
          });
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append("photos", f));
        await api(`/listings/${listing._id}/photos`, {
          method: "POST",
          form: fd,
        });
      }
      navigate("/my-listings");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async (url: string) => {
    try {
      const { listing } = await api<{ listing: Listing }>(
        `/listings/${id}/photos`,
        { method: "DELETE", body: { url } },
      );
      setPhotos(listing.photos);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save(true);
  };

  if (loading) return <Spinner />;
  return (
    <>
      <PageHead
        title={id ? "Edit listing" : "New listing"}
        subtitle="Rent, location, photos and availability"
      />
      <form className="stack" onSubmit={submit}>
        <div className="card stack">
          <label className="field">
            <span>Title</span>
            <input
              className="input"
              required
              minLength={5}
              maxLength={120}
              value={form.title}
              onChange={set("title")}
              placeholder="Bright single room, attached bath"
            />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              className="input"
              maxLength={3000}
              value={form.description}
              onChange={set("description")}
              placeholder="What's nearby, house rules, utilities included…"
            />
          </label>
          <div className="grid grid-4">
            <label className="field">
              <span>Room type</span>
              <select
                className="input"
                value={form.roomType}
                onChange={set("roomType")}
              >
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t[0].toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Beds</span>
              <input
                className="input"
                type="number"
                min={1}
                max={20}
                required
                value={form.beds}
                onChange={set("beds")}
              />
            </label>
            <label className="field">
              <span>Monthly rent (NPR)</span>
              <input
                className="input"
                type="number"
                min={0}
                required
                value={form.rent}
                onChange={set("rent")}
              />
            </label>
            <label className="field">
              <span>Deposit (NPR)</span>
              <input
                className="input"
                type="number"
                min={0}
                value={form.deposit}
                onChange={set("deposit")}
                placeholder="Same as rent"
              />
            </label>
          </div>
          <label className="field" style={{ maxWidth: 240 }}>
            <span>Available from</span>
            <input
              className="input"
              type="date"
              value={form.availableFrom}
              onChange={set("availableFrom")}
            />
          </label>
        </div>

        <div className="card stack">
          <h3 style={{ fontSize: 15 }}>Location</h3>
          <div className="grid grid-3">
            <label className="field">
              <span>Area</span>
              <input
                className="input"
                required
                value={form.area}
                onChange={set("area")}
                placeholder="Baneshwor"
              />
            </label>
            <label className="field">
              <span>City</span>
              <input
                className="input"
                value={form.city}
                onChange={set("city")}
              />
            </label>
            <label className="field">
              <span>Address</span>
              <input
                className="input"
                value={form.address}
                onChange={set("address")}
                placeholder="Ward 10, near…"
              />
            </label>
          </div>
          <div className="grid grid-3" style={{ alignItems: "end" }}>
            <label className="field">
              <span>Latitude (for the map)</span>
              <input
                className="input"
                type="number"
                step="any"
                min={-90}
                max={90}
                value={form.lat}
                onChange={set("lat")}
                placeholder="27.6915"
              />
            </label>
            <label className="field">
              <span>Longitude</span>
              <input
                className="input"
                type="number"
                step="any"
                min={-180}
                max={180}
                value={form.lng}
                onChange={set("lng")}
                placeholder="85.3420"
              />
            </label>
            <button type="button" className="btn btn-ghost" onClick={locate}>
              <LocateFixed size={16} /> Use my location
            </button>
          </div>
        </div>

        <div className="card stack">
          <h3 style={{ fontSize: 15 }}>Amenities</h3>
          <div className="tabs" style={{ margin: 0 }}>
            {AMENITIES.map((a) => (
              <button
                type="button"
                key={a}
                aria-pressed={form.amenities.includes(a)}
                onClick={() => toggleAmenity(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        <div className="card stack">
          <h3 style={{ fontSize: 15 }}>Photos</h3>
          {photos.length > 0 && (
            <div className="photo-grid">
              {photos.map((p) => (
                <figure key={p}>
                  <img src={p} alt="Room" />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => removePhoto(p)}
                    aria-label="Remove photo"
                  >
                    <X size={14} />
                  </button>
                </figure>
              ))}
            </div>
          )}
          <input
            className="input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) =>
              setFiles(Array.from(e.target.files || []).slice(0, 8))
            }
            aria-label="Upload photos"
          />
          <p className="muted small">
            JPEG, PNG or WebP, up to 5 MB each, 12 photos per listing.
          </p>
        </div>

        <Alert>{error}</Alert>
        {status === "hidden" && (
          <Alert>
            This listing was hidden by an admin and cannot be republished.
          </Alert>
        )}
        <div className="row">
          {status !== "hidden" && (
            <button
              className="btn btn-primary"
              disabled={busy || !user?.landlordApproved}
              title={user?.landlordApproved ? "" : "Awaiting admin approval"}
            >
              {busy ? "Saving…" : "Save & publish"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => save(false)}
          >
            {status === "hidden" ? "Save changes" : "Save as draft"}
          </button>
          <button
            type="button"
            className="link-btn"
            onClick={() => navigate("/my-listings")}
          >
            Cancel
          </button>
        </div>
      </form>
    </>
  );
}
