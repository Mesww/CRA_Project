import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alert } from "@mui/material";
import { fetchCondos, isAbortError } from "../api/client";
import { ApiError, type CondoListing, type CondoListQuery } from "../api/types";
import { CondoPhotoImage } from "../components/CondoPhotoImage";
import { PublicLayout } from "../components/PublicLayout";
import { safeHttpsUrl } from "../utils/urlGuard";
import {
  buildCondoListQuery,
  type CondoListSort,
  type FilterDraft,
} from "./condoListQuery";
import unoraHero from "../assets/unora-hero.webp";

const blank: FilterDraft = {
  search: "",
  minPrice: "",
  maxPrice: "",
  minBedrooms: "",
  maxBedrooms: "",
  minBathrooms: "",
  maxBathrooms: "",
  minSize: "",
  maxSize: "",
};
const pageSize = 9;
const money = (n: number) =>
  new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(n);

export function PublicCondoPage() {
  const [draft, setDraft] = useState<FilterDraft>(blank);
  const [applied, setApplied] = useState<FilterDraft>(blank);
  const [sort, setSort] = useState<CondoListSort>({
    field: "id",
    direction: "desc",
  });
  const [draftSort, setDraftSort] = useState<CondoListSort>({
    field: "id",
    direction: "desc",
  });
  const location = useLocation();
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<CondoListing[]>([]);
  const [total, setTotal] = useState(0);
  const [settledRequestKey, setSettledRequestKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [queryTick, setQueryTick] = useState(0);
  const query = useMemo(
    () => buildCondoListQuery(applied, sort, page, pageSize),
    [applied, sort, page],
  );
  const queryIdentity = JSON.stringify(query);
  const requestKey = `${queryIdentity}:${queryTick}`;
  const loading = settledRequestKey !== requestKey;
  const [hasLoaded, setHasLoaded] = useState(false);
  const refreshing = loading && hasLoaded;

  useEffect(() => {
    const controller = new AbortController();
    void fetchCondos(query, controller.signal, false)
      .then((response) => {
        if (controller.signal.aborted) return;
        setError(null);
        setRows(response.data);
        setTotal(response.total);
        setHasLoaded(true);
        if (response.offset !== query.offset || response.limit !== query.limit)
          setError("The service returned inconsistent pagination data.");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted || isAbortError(caught)) return;
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Unable to load condo listings.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setSettledRequestKey(requestKey);
      });
    return () => controller.abort();
  }, [query, queryTick, requestKey]);

  const change = (key: keyof FilterDraft, value: string) =>
    setDraft((old) => ({ ...old, [key]: value }));
  const apply = (event: FormEvent) => {
    event.preventDefault();
    setPage(0);
    setApplied({ ...draft });
    setSort(draftSort);
    // setFiltersOpen(false);
  };
  const reset = () => {
    setDraft(blank);
    setApplied(blank);
    setDraftSort({ field: "id", direction: "desc" });
    setSort({ field: "id", direction: "desc" });
    setPage(0);
    // setFiltersOpen(false);
  };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (!location.hash) return;
    requestAnimationFrame(() =>
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }, [location.pathname, location.hash, location.key]);


  return (
    <PublicLayout>
      <main className="unora-condo-page">
        <section
          className={`unora-hero`}
          id="home"
        > 
        <div className="unora-hero-stage">

          <div className="unora-hero-copy">
            <p className="unora-eyebrow">CONDO RENTAL AGENT</p>
            <h1>
              Your Place,
              <br />
              <em>Your Pace.</em>
            </h1>
            <p className="unora-hero-thai">
              คัดสรรคอนโดให้เข้ากับไลฟ์สไตล์ของคุณ
              <br />
              เช่าง่าย ได้ที่อยู่ที่ใช่ ในเมืองที่คุณรัก
            </p>
            <Link className="unora-text-cta" to="/condos#condo-list">
              Browse Condos <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="unora-hero-art">
            <img
              src={unoraHero}
              alt="Warm minimalist condominium living room"
              fetchPriority="high"
            />
          </div>
        </div>

          <form
            className="unora-search"
            onSubmit={apply}
            aria-label="Search condo rentals"
          >
            <label className="search-field search-location">
              <span>CONDO OR PROPERTY</span>
              <input
                value={draft.search}
                onChange={(e) => change("search", e.target.value)}
                placeholder="Search by condo name or code"
                aria-label="Search by condo name or property code"
              />
            </label>
            <label className="search-field">
              <span>MONTHLY BUDGET</span>
              <div className="budget-inputs">
                <input
                  inputMode="numeric"
                  type="number"
                  min="0"
                  value={draft.minPrice}
                  onChange={(e) => change("minPrice", e.target.value)}
                  placeholder="Min ฿"
                  aria-label="Minimum monthly rent"
                />
                <b>–</b>
                <input
                  inputMode="numeric"
                  type="number"
                  min="0"
                  value={draft.maxPrice}
                  onChange={(e) => change("maxPrice", e.target.value)}
                  placeholder="Max ฿"
                  aria-label="Maximum monthly rent"
                />
              </div>
            </label>
            <label className="search-field">
              <span>BEDROOMS</span>
              <select
                value={draft.minBedrooms}
                onChange={(e) => change("minBedrooms", e.target.value)}
                aria-label="Minimum number of bedrooms"
              >
                <option value="">Any rooms</option>
                <option value="1">1 bedroom+</option>
                <option value="2">2 bedrooms+</option>
                <option value="3">3 bedrooms+</option>
              </select>
            </label>
            <button className="search-submit" type="submit">
              <span className="search-icon" aria-hidden="true">
                ⌕
              </span>
              <span>Search</span>
            </button>
            <button
              type="button"
              className="advanced-toggle"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              {filtersOpen ? "Close filters −" : "Advanced filters +"}
            </button>
            <div
              className={`advanced-filters-wrap${filtersOpen ? " is-open" : ""}`}
              aria-hidden={!filtersOpen}
              inert={!filtersOpen}
            >
              <div className="advanced-filters">
                <label>
                  Minimum bedrooms
                  <input
                    type="number"
                    min="0"
                    value={draft.minBedrooms}
                    onChange={(e) => change("minBedrooms", e.target.value)}
                  />
                </label>
                <label>
                  Maximum bedrooms
                  <input
                    type="number"
                    min="0"
                    value={draft.maxBedrooms}
                    onChange={(e) => change("maxBedrooms", e.target.value)}
                  />
                </label>
                <label>
                  Minimum bathrooms
                  <input
                    type="number"
                    min="0"
                    value={draft.minBathrooms}
                    onChange={(e) => change("minBathrooms", e.target.value)}
                  />
                </label>
                <label>
                  Maximum bathrooms
                  <input
                    type="number"
                    min="0"
                    value={draft.maxBathrooms}
                    onChange={(e) => change("maxBathrooms", e.target.value)}
                  />
                </label>
                <label>
                  Minimum size (m²)
                  <input
                    type="number"
                    min="0"
                    value={draft.minSize}
                    onChange={(e) => change("minSize", e.target.value)}
                  />
                </label>
                <label>
                  Maximum size (m²)
                  <input
                    type="number"
                    min="0"
                    value={draft.maxSize}
                    onChange={(e) => change("maxSize", e.target.value)}
                  />
                </label>
                <label>
                  Sort by
                  <select
                    value={`${draftSort.field}:${draftSort.direction}`}
                    onChange={(e) => {
                      const [field, direction] = e.target.value.split(":");
                      setDraftSort({
                        field: field as CondoListQuery["sortBy"],
                        direction: direction as CondoListQuery["sortOrder"],
                      });
                    }}
                  >
                    <option value="id:desc">Newest</option>
                    <option value="price:asc">Price: low to high</option>
                    <option value="price:desc">Price: high to low</option>
                    <option value="size:desc">Largest size</option>
                    <option value="size:asc">Smallest size</option>
                  </select>
                </label>
                <div className="advanced-actions">
                  <button type="button" onClick={reset}>
                    Reset
                  </button>
                  <button type="submit">Apply filters</button>
                </div>
              </div>
            </div>
          </form>
        </section>

        <section className="unora-listings" id="condo-list">
          <div className="list-heading">
            <div>
              <p className="unora-eyebrow">CONDO LIST</p>
              <h2>Available Condos</h2>
            </div>
            <p className="listing-count">
              {loading
                ? "Finding your next place…"
                : `${total} ${total === 1 ? "space" : "spaces"} to explore`}
            </p>
          </div>
          {error && !loading && (
            <Alert
              severity="error"
              action={
                <button onClick={() => setQueryTick((v) => v + 1)}>
                  Retry
                </button>
              }
            >
              {error}
            </Alert>
          )}
          {refreshing && (
            <p className="condo-refresh-status" role="status" aria-label="Refreshing condo listings">
              Updating condo listings…
            </p>
          )}
          {!hasLoaded && loading ? (
            <div
              className="unora-grid"
              role="status"
              aria-label="Loading condo listings"
            >
              <span className="condo-skeleton-status-text">Loading condo listings</span>
              {Array.from({ length: pageSize }, (_, index) => (
                <article
                  className="condo-card condo-card-skeleton"
                  key={index}
                  aria-hidden="true"
                >
                  <div className="card-image-link condo-skeleton-image" />
                  <div className="card-copy">
                    <div className="condo-skeleton-title-row">
                      <span className="condo-skeleton-block condo-skeleton-title" />
                      <span className="condo-skeleton-block condo-skeleton-map" />
                    </div>
                    <div className="condo-skeleton-block condo-skeleton-meta" />
                    <div className="card-foot">
                      <span className="condo-skeleton-block condo-skeleton-price" />
                      <span className="condo-skeleton-block condo-skeleton-link" />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : !error && rows.length === 0 ? (
            <div className="public-empty">
              <span>⌂</span>
              <h3>No condos found</h3>
              <p>Try adjusting your search or clearing the filters.</p>
              <button onClick={reset}>Clear filters</button>
            </div>
          ) : (
            <div className={`unora-grid${refreshing ? " is-refreshing" : ""}`} aria-busy={refreshing}>
              {rows.map((listing) => (
                <CondoCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}
          {total > pageSize && (
            <nav className="pagination" aria-label="Listing pages">
              <button
                disabled={loading || page === 0}
                onClick={() => setPage(page - 1)}
                aria-label="Previous page"
              >
                ←
              </button>
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <button
                disabled={loading || page + 1 >= totalPages}
                onClick={() => setPage(page + 1)}
                aria-label="Next page"
              >
                →
              </button>
            </nav>
          )}
        </section>
        <section className="unora-about" id="about">
          <p className="unora-eyebrow">A LITTLE MORE YOU</p>
          <h2>Find a place that feels like yours.</h2>
          <p>
            Thoughtfully selected homes for the way you live, work, and unwind.
          </p>
        </section>
      </main>
    </PublicLayout>
  );
}

function CondoCard({ listing }: { listing: CondoListing }) {
  const photo =
    listing.photos.find((item) => item.isCover) ?? listing.photos[0];
  const mapUrl = safeHttpsUrl(listing.googleMapsUrl);
  return (
    <article className="condo-card">
      <Link
        className="card-image-link"
        to={`/condos/${encodeURIComponent(listing.id)}`}
        aria-label={`View ${listing.condoName}`}
      >
        {photo ? (
          <CondoPhotoImage
            url={photo.url}
            alt={`${listing.condoName} condo`}
            lazy
            sx={{
              width: "100%",
              height: "100%",
              minHeight: 150,
              objectFit: "cover",
            }}
          />
        ) : (
          <div
            className="photo-fallback"
            role="img"
            aria-label={`No photo available for ${listing.condoName}`}
          >
            <span>UNORA</span>
          </div>
        )}
      </Link>
      <div className="card-copy">
        <div className="card-title-row">
          <h3>
            <Link to={`/condos/${encodeURIComponent(listing.id)}`}>
              {listing.condoName}
            </Link>
          </h3>
          {mapUrl && (
            <a
              className="map-link"
              href={mapUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open map for ${listing.condoName}`}
            >
              ↗
            </a>
          )}
        </div>
        <p className="card-meta">
          {listing.bedrooms === 0
            ? "Studio"
            : `${listing.bedrooms} bed${listing.bedrooms === 1 ? "" : "s"}`}{" "}
          <i /> {listing.bathrooms} bath <i /> {listing.size} m²
        </p>
        <div className="card-foot">
          <p>
            <strong>{money(listing.price)}</strong>
            <span> / month</span>
          </p>
          <Link
            to={`/condos/${encodeURIComponent(listing.id)}`}
            className="view-link"
          >
            View details <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
