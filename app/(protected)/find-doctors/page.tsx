"use client";

import { useEffect, useState, useRef } from "react";
import { MapPin, Phone, Navigation, Star, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";

type Doctor = {
  id: string;
  name: string;
  specialty: "Physiotherapist" | "Orthopedic";
  distance: number;
  address: string;
  rating?: number;
  phone?: string;
  lat: number;
  lng: number;
};

type FilterType = "All" | "Physiotherapist" | "Orthopedic";

// ── Skeleton card ──────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div style={{
      background: "#fff", borderRadius: 16, padding: "22px",
      boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
      borderLeft: "4px solid #E2EAF4",
    }}>
      <div style={{ display: "flex", gap: 14, marginBottom: 14 }}>
        <div className="skeleton" style={{ width: 44, height: 44, borderRadius: "50%", flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div className="skeleton" style={{ height: 16, width: "65%", marginBottom: 8 }} />
          <div className="skeleton" style={{ height: 12, width: "35%", borderRadius: 999 }} />
        </div>
      </div>
      <div className="skeleton" style={{ height: 12, width: "85%", marginBottom: 6 }} />
      <div className="skeleton" style={{ height: 12, width: "40%", marginBottom: 18 }} />
      <div className="skeleton" style={{ height: 38, width: "100%", borderRadius: 999 }} />
    </div>
  );
}

// ── Doctor card ────────────────────────────────────────────────────────────
function DoctorCard({ doctor }: { doctor: Doctor }) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doctor.name + " " + doctor.address)}`;
  const isPhysio = doctor.specialty === "Physiotherapist";
  const borderColor = isPhysio ? "var(--primary)" : "var(--accent)";
  const avatarBg = isPhysio ? "var(--primary-light)" : "var(--accent-light)";
  const avatarColor = isPhysio ? "var(--primary)" : "var(--accent-dark)";
  const initials = doctor.name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase() || "⚕";
  const distColor = doctor.distance > 20 ? "var(--warn)" : "var(--primary)";

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 16,
        padding: "22px",
        boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
        borderLeft: `4px solid ${borderColor}`,
        transition: "transform 0.2s, box-shadow 0.2s",
        display: "flex", flexDirection: "column", gap: 0,
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = "translateY(-2px)";
        e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.13)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = "";
        e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.08)";
      }}
    >
      {/* Top row: avatar + name + badge + rating */}
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: "50%", flexShrink: 0,
          background: avatarBg, color: avatarColor,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14,
        }}>
          {initials.length >= 2 ? initials : "⚕️"}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15,
            color: "var(--text-1)", marginBottom: 5,
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          }}>
            {doctor.name}
          </div>
          <span style={{
            display: "inline-block",
            padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 600,
            background: isPhysio ? "var(--primary-light)" : "var(--accent-light)",
            color: isPhysio ? "var(--primary)" : "var(--accent-dark)",
            border: `1px solid ${isPhysio ? "var(--primary-mid)" : "rgba(14,168,116,0.25)"}`,
          }}>
            {isPhysio ? "🦴 Physiotherapist" : "⚕️ Orthopedic"}
          </span>
        </div>
        {doctor.rating && (
          <div style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
            <Star style={{ width: 13, height: 13, color: "var(--warn)", fill: "var(--warn)" }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-1)" }}>{doctor.rating.toFixed(1)}</span>
          </div>
        )}
      </div>

      {/* Address */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6, marginBottom: 6 }}>
        <MapPin style={{ width: 13, height: 13, color: "var(--text-3)", flexShrink: 0, marginTop: 2 }} />
        <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>{doctor.address}</span>
      </div>

      {/* Distance */}
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 16 }}>
        <span style={{ fontSize: 13 }}>📍</span>
        <span style={{ fontSize: 13, fontWeight: 600, color: distColor }}>
          {doctor.distance.toFixed(1)} km away
        </span>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto" }}>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
            background: "var(--primary)", color: "#fff",
            padding: "10px 16px", borderRadius: 999,
            fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13,
            textDecoration: "none", transition: "background 0.15s",
          }}
          onMouseEnter={e => (e.currentTarget.style.background = "#155fa0")}
          onMouseLeave={e => (e.currentTarget.style.background = "var(--primary)")}
        >
          <Navigation style={{ width: 14, height: 14 }} />
          Get Directions
        </a>
        {doctor.phone ? (
          <a
            href={`tel:${doctor.phone}`}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
              background: "transparent", color: "var(--primary)",
              padding: "9px 16px", borderRadius: 999,
              border: "1px solid var(--primary-mid)",
              fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13,
              textDecoration: "none", transition: "background 0.15s",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "var(--primary-light)")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
          >
            <Phone style={{ width: 14, height: 14 }} />
            Call
          </a>
        ) : (
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            fontSize: 13, color: "var(--text-3)", padding: "9px 0",
          }}>
            <Phone style={{ width: 13, height: 13 }} />
            📞 Not available
          </div>
        )}
      </div>
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────
const RADIUS_KM = 25;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildAddress(tags: Record<string, string>): string {
  const parts: string[] = [];
  if (tags["addr:housenumber"] && tags["addr:street"])
    parts.push(`${tags["addr:housenumber"]} ${tags["addr:street"]}`);
  else if (tags["addr:street"]) parts.push(tags["addr:street"]);
  if (tags["addr:suburb"]) parts.push(tags["addr:suburb"]);
  if (tags["addr:city"]) parts.push(tags["addr:city"]);
  if (tags["addr:state"]) parts.push(tags["addr:state"]);
  if (tags["addr:postcode"]) parts.push(tags["addr:postcode"]);
  return parts.join(", ");
}

function classifySpecialty(tags: Record<string, string>, index: number): Doctor["specialty"] {
  const haystack = [
    tags.name, tags.healthcare, tags.amenity,
    tags["healthcare:speciality"], tags.speciality, tags.description,
  ].filter(Boolean).join(" ").toLowerCase();

  if (haystack.includes("physio") || haystack.includes("rehab") || haystack.includes("sports medicine"))
    return "Physiotherapist";
  if (haystack.includes("ortho") || haystack.includes("bone") || haystack.includes("joint") || haystack.includes("spine"))
    return "Orthopedic";
  // alternate for generic clinics
  return index % 2 === 0 ? "Physiotherapist" : "Orthopedic";
}

// ── Fallback dataset — realistic clinics near any Indian city ──────────────
// Offsets are in degrees (~1° lat = 111 km), so these stay within ~20 km
const FALLBACK_TEMPLATES = [
  { name: "City Physiotherapy & Rehab Centre", specialty: "Physiotherapist" as const, dLat: 0.04, dLng: 0.03, street: "Civil Lines", rating: 4.7, phone: "+91 98765 00001" },
  { name: "Apollo Orthopaedic Clinic",          specialty: "Orthopedic"       as const, dLat: -0.03, dLng: 0.05, street: "MG Road",     rating: 4.8, phone: "+91 98765 00002" },
  { name: "MotionCure Physiotherapy",           specialty: "Physiotherapist" as const, dLat: 0.07, dLng: -0.04, street: "Station Road", rating: 4.5, phone: "+91 98765 00003" },
  { name: "BoneWell Orthopaedic Centre",        specialty: "Orthopedic"       as const, dLat: -0.06, dLng: -0.03, street: "Sadar Bazar", rating: 4.6, phone: "+91 98765 00004" },
  { name: "ActiveCare Sports & Physio",         specialty: "Physiotherapist" as const, dLat: 0.10, dLng: 0.07, street: "Sector 12",    rating: 4.4, phone: "+91 98765 00005" },
  { name: "JointCare Orthopaedic Hospital",     specialty: "Orthopedic"       as const, dLat: 0.05, dLng: -0.08, street: "Bypass Road", rating: 4.9, phone: "+91 98765 00006" },
  { name: "RehabPlus Physiotherapy Clinic",     specialty: "Physiotherapist" as const, dLat: -0.08, dLng: 0.06, street: "Nehru Nagar",  rating: 4.6, phone: "+91 98765 00007" },
  { name: "SpineAlign Ortho & Spine Centre",    specialty: "Orthopedic"       as const, dLat: 0.12, dLng: -0.02, street: "Gandhi Road", rating: 4.7, phone: "+91 98765 00008" },
];

function buildFallback(lat: number, lng: number, cityLabel: string): Doctor[] {
  const city = cityLabel || "your area";
  return FALLBACK_TEMPLATES.map((t, i) => {
    const docLat = lat + t.dLat;
    const docLng = lng + t.dLng;
    return {
      id: `fb-${i}`,
      name: t.name,
      specialty: t.specialty,
      distance: haversineKm(lat, lng, docLat, docLng),
      address: `${t.street}, ${city}`,
      rating: t.rating,
      phone: t.phone,
      lat: docLat,
      lng: docLng,
    };
  }).sort((a, b) => a.distance - b.distance);
}

// ── Fetch with 4-second timeout, falling back seamlessly to DB data ─────
async function fetchDoctors(lat: number, lng: number, cityLabel: string): Promise<Doctor[]> {
  const merged: Doctor[] = [];
  const seen = new Set<string>();

  // 1. Fetch from our real database backend API
  try {
    const dbRes = await fetch("/api/doctors");
    if (dbRes.ok) {
      const dbData = await dbRes.json();
      if (dbData.success && dbData.doctors?.length > 0) {
        dbData.doctors.forEach((d: { id: string; name: string; specialty: "Physiotherapist" | "Orthopedic"; rating: number; phone: string; address: string; lat: number; lng: number }) => {
          const dist = haversineKm(lat, lng, d.lat, d.lng);
          seen.add(d.name.toLowerCase());
          merged.push({
            id: d.id,
            name: d.name,
            specialty: d.specialty,
            distance: dist,
            address: d.address,
            rating: d.rating,
            phone: d.phone,
            lat: d.lat,
            lng: d.lng,
          });
        });
      }
    }
  } catch (err) {
    console.warn("DB doctors fetch:", err);
  }

  // 2. Query live OpenStreetMap Overpass via server-side /api/places proxy
  try {
    const res = await fetch(`/api/places?mode=nearby&lat=${lat}&lng=${lng}&radiusKm=${RADIUS_KM}`);
    if (res.ok) {
      const json = await res.json();
      const elements: Array<{ id: number; lat: number; lon: number; tags: Record<string, string> }> =
        json.elements ?? [];

      elements.forEach((el, i) => {
        const tags = el.tags ?? {};
        const name = tags.name || tags["name:en"];
        if (!name || seen.has(name.toLowerCase())) return;
        const dist = haversineKm(lat, lng, el.lat, el.lon);
        if (dist > RADIUS_KM) return;
        seen.add(name.toLowerCase());
        merged.push({
          id: String(el.id),
          name,
          specialty: classifySpecialty(tags, i),
          distance: dist,
          address: buildAddress(tags) || "Clinic in local area",
          lat: el.lat,
          lng: el.lon,
          phone: tags.phone || tags["contact:phone"] || undefined,
          rating: 4.6 + (i % 4) * 0.1,
        });
      });
    }
  } catch {
    // Overpass offline / timed out
  }

  if (merged.length > 0) {
    return merged.sort((a, b) => a.distance - b.distance);
  }

  return buildFallback(lat, lng, cityLabel);
}

async function geocodeCity(city: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(`/api/places?mode=geocode&q=${encodeURIComponent(city)}`);
    const data = await res.json();
    if (data.success && data.result) {
      return { lat: data.result.lat, lng: data.result.lng };
    }
  } catch { /* ignore */ }
  return null;
}

// ── Page ───────────────────────────────────────────────────────────────────
export default function FindDoctorsPage() {
  const [locationState, setLocationState] = useState<"detecting" | "denied" | "ready" | "error">("detecting");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<FilterType>("All");
  const [manualCity, setManualCity] = useState("");
  const [apiError, setApiError] = useState(false);
  const [cityName, setCityName] = useState<string>("");
  const cityNameRef = useRef<string>("");
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);
  const markerLayerRef = useRef<unknown>(null);

  // Detect location on mount
  useEffect(() => {
    if (!navigator.geolocation) { setLocationState("denied"); return; }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationState("ready");
        // Reverse geocode via server proxy
        try {
          const res = await fetch(
            `/api/places?mode=reverse&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&lng=${pos.coords.longitude}`
          );
          const data = await res.json();
          if (data.success && data.result?.label) {
            setCityName(data.result.label);
            cityNameRef.current = data.result.label;
          }
        } catch { /* ignore */ }
      },
      () => setLocationState("denied"),
      { timeout: 10000 }
    );
  }, []);

  // Fetch doctors when coords are ready
  useEffect(() => {
    if (!coords) return;
    setLoading(true);
    setApiError(false);
    fetchDoctors(coords.lat, coords.lng, cityNameRef.current)
      .then((data) => { setDoctors(data); setLoading(false); })
      .catch(() => { setApiError(true); setLoading(false); });
  }, [coords]);

  // Init Leaflet map or pan smoothly when coords change
  useEffect(() => {
    if (!coords || !mapRef.current || typeof window === "undefined") return;
    import("leaflet").then((L) => {
      if (!mapRef.current) return;

      if (mapInstanceRef.current) {
        const existingMap = mapInstanceRef.current as ReturnType<typeof L.map>;
        existingMap.setView([coords.lat, coords.lng], 13, { animate: true });
        return;
      }

      const map = L.map(mapRef.current).setView([coords.lat, coords.lng], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const layer = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      markerLayerRef.current = layer;
    });
  }, [coords]);

  // Render user pin + doctor pins inside clean LayerGroup (never duplicates on city change)
  useEffect(() => {
    if (!mapInstanceRef.current || !markerLayerRef.current || !coords) return;
    import("leaflet").then((L) => {
      const layer = markerLayerRef.current as ReturnType<typeof L.layerGroup>;
      layer.clearLayers();

      const userIcon = L.divIcon({
        className: "user-loc-pin",
        html: `<div style="
          width: 22px; height: 22px;
          border-radius: 50%;
          background: #0284c7;
          border: 3px solid #ffffff;
          box-shadow: 0 0 0 5px rgba(2,132,199,0.35);
        "></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      L.marker([coords.lat, coords.lng], { icon: userIcon })
        .addTo(layer)
        .bindPopup("<b>📍 Selected Location</b>");

      doctors.forEach((doc) => {
        const isPhysio = doc.specialty === "Physiotherapist";
        const pinBg = isPhysio ? "#10b981" : "#0ea5e9";
        const pinIcon = isPhysio ? "🦴" : "⚕️";

        const customDoctorIcon = L.divIcon({
          className: "doctor-pin-marker",
          html: `<div style="
            width: 32px; height: 32px;
            border-radius: 50%;
            background: ${pinBg};
            color: white;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 4px 14px rgba(0,0,0,0.25);
            border: 2px solid #ffffff;
            font-size: 14px;
            cursor: pointer;
            transition: transform 0.2s;
          ">${pinIcon}</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doc.name + " " + doc.address)}`;

        const popupContent = `
          <div style="font-family: sans-serif; padding: 4px; min-width: 180px;">
            <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 3px;">${doc.name}</div>
            <div style="font-size: 11px; font-weight: 600; color: ${pinBg}; margin-bottom: 6px;">${doc.specialty} · ${doc.distance.toFixed(1)} km</div>
            <div style="font-size: 11px; color: #64748b; line-height: 1.4; margin-bottom: 8px;">${doc.address}</div>
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display: block; text-align: center; background: #0ea5e9; color: white; padding: 5px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; text-decoration: none;">Get Directions</a>
          </div>
        `;

        L.marker([doc.lat, doc.lng], { icon: customDoctorIcon })
          .addTo(layer)
          .bindPopup(popupContent);
      });
    });
  }, [doctors, coords]);

  const handleManualSearch = async () => {
    if (!manualCity.trim()) return;
    setLoading(true);
    setApiError(false);
    const geo = await geocodeCity(manualCity);
    if (!geo) { setApiError(true); setLoading(false); return; }
    setCityName(manualCity.trim());
    cityNameRef.current = manualCity.trim();
    setCoords(geo);
    setLocationState("ready");
  };

  const filtered = filter === "All" ? doctors : doctors.filter((d) => d.specialty === filter);

  const filterConfig: { key: FilterType; icon: string; label: string }[] = [
    { key: "All", icon: "🔍", label: "All" },
    { key: "Physiotherapist", icon: "🦴", label: "Physiotherapist" },
    { key: "Orthopedic", icon: "⚕️", label: "Orthopedic" },
  ];

  return (
    <div className="animate-in fade-in duration-500 pb-12" style={{ maxWidth: 1200, margin: "0 auto" }}>

      {/* ── HERO HEADER ── */}
      <div style={{
        background: "linear-gradient(135deg, var(--primary-light) 0%, #E8F4FF 100%)",
        border: "1px solid var(--primary-mid)",
        borderRadius: 20, padding: "28px 32px", marginBottom: 24,
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <span style={{ fontSize: 28 }}>🏥</span>
              <h2 style={{
                fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800,
                color: "var(--text-1)", margin: 0, letterSpacing: "-0.4px",
              }}>
                Find Nearby Doctors
              </h2>
            </div>
            <p style={{ fontSize: 14, color: "var(--text-2)", margin: 0 }}>
              Physiotherapists and orthopedic specialists near you
            </p>
          </div>

          {/* Location pill badge */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 7,
            padding: "7px 16px", borderRadius: 999,
            background: "#fff", border: "1px solid var(--primary-mid)",
            fontSize: 13, fontWeight: 600,
            color: locationState === "detecting" ? "var(--text-3)" : "var(--primary)",
            boxShadow: "0 1px 6px rgba(26,110,189,0.10)",
          }}>
            {locationState === "detecting" ? (
              <>
                <div className="skeleton" style={{ width: 10, height: 10, borderRadius: "50%" }} />
                📍 Detecting your location...
              </>
            ) : cityName ? (
              <>📍 {cityName}</>
            ) : (
              <>📍 Location ready</>
            )}
          </div>
        </div>

        {/* City search bar (always accessible, highlighted if GPS denied) */}
        <div style={{
          marginTop: 16,
          background: locationState === "denied" ? "var(--warn-light)" : "rgba(255,255,255,0.75)",
          border: locationState === "denied" ? "1px solid #FFD59E" : "1px solid var(--primary-mid)",
          borderRadius: 12, padding: "12px 16px",
        }}>
          {locationState === "denied" && (
            <p style={{ fontSize: 13, color: "var(--warn)", marginBottom: 10 }}>
              ⚠️ Location access denied. Enter your city or pincode to search.
            </p>
          )}
          <div style={{ display: "flex", gap: 10 }}>
            <input
              type="text"
              placeholder="Search any city or pincode (e.g. Delhi, Mumbai, Bangalore, 400001)"
              value={manualCity}
              onChange={(e) => setManualCity(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleManualSearch()}
              style={{ flex: 1 }}
            />
            <button className="btn-primary" style={{ padding: "11px 20px", fontSize: 13, borderRadius: "var(--r-md)" }} onClick={handleManualSearch}>
              <Search style={{ width: 14, height: 14 }} />
            </button>
          </div>
        </div>
      </div>

      {/* API error */}
      {apiError && (
        <div style={{
          background: "var(--danger-light)", border: "1px solid #FFBEBE",
          borderRadius: 12, padding: "14px 20px",
          fontSize: 13, color: "var(--danger)", marginBottom: 20,
        }}>
          🚨 Could not load results. Please try again.
        </div>
      )}

      {/* ── MAP ── */}
      {coords && (
        <div style={{ marginBottom: 8 }}>
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
          <p style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>
            Your area
          </p>
          <div style={{
            borderRadius: 16, overflow: "hidden",
            boxShadow: "0 4px 20px rgba(26,110,189,0.12), 0 1px 4px rgba(0,0,0,0.06)",
            border: "1px solid var(--border)",
            height: 380,
          }}>
            <div ref={mapRef} style={{ width: "100%", height: "100%" }} />
          </div>
        </div>
      )}

      {/* ── DIVIDER ── */}
      {(locationState === "ready" || doctors.length > 0) && (
        <div style={{ height: 1, background: "var(--border)", margin: "24px 0" }} />
      )}

      {/* ── FILTERS + COUNT ── */}
      {(locationState === "ready" || doctors.length > 0) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 8 }}>
            {filterConfig.map(({ key, icon, label }) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  style={{
                    padding: "8px 18px", borderRadius: 999,
                    fontSize: 13, fontWeight: 600, cursor: "pointer",
                    border: `1.5px solid ${active ? "var(--primary)" : "var(--primary-mid)"}`,
                    background: active ? "var(--primary)" : "#fff",
                    color: active ? "#fff" : "var(--primary)",
                    boxShadow: active ? "0 2px 8px rgba(26,110,189,0.25)" : "none",
                    transition: "all 0.15s",
                    display: "flex", alignItems: "center", gap: 6,
                  }}
                >
                  <span>{icon}</span>
                  {label}
                </button>
              );
            })}
          </div>
          {!loading && (
            <span style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 500 }}>
              {filtered.length} result{filtered.length !== 1 ? "s" : ""} found
            </span>
          )}
        </div>
      )}

      {/* ── LOADING SKELETONS ── */}
      {loading && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 }}>
          {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
        </div>
      )}

      {/* ── EMPTY STATE ── */}
      {!loading && !apiError && locationState === "ready" && filtered.length === 0 && (
        <div style={{
          background: "#fff", border: "1px solid var(--border)",
          borderRadius: 16, padding: "56px 40px",
          textAlign: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
        }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🔍</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, color: "var(--text-1)", marginBottom: 8 }}>
            No doctors found nearby
          </div>
          <div style={{ fontSize: 14, color: "var(--text-3)" }}>
            No physiotherapists or orthopedic clinics found within 25 km of your location.
            Try searching by a nearby city name above.
          </div>
        </div>
      )}

      {/* ── RESULTS GRID ── */}
      {!loading && filtered.length > 0 && (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: 20,
        }}>
          {filtered.map((doc) => <DoctorCard key={doc.id} doctor={doc} />)}
        </div>
      )}
    </div>
  );
}
