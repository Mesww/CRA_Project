import { useEffect, useState } from "react";
import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { fetchCondo, isAbortError } from "../api/client";
import type { CondoListing } from "../api/types";
import { ApiError } from "../api/types";
import { AppShell } from "../components/AppShell";
import { PublicLayout } from "../components/PublicLayout";
import { ErrorState, LoadingState } from "../components/NoticeState";
import { useAuth } from "../auth/AuthContext";
import { CondoPhotoImage } from "../components/CondoPhotoImage";
import { openStreetMapEmbedUrl } from "./openStreetMapEmbedUrl";
import { safeHttpsUrl } from "../utils/urlGuard";

function formatPrice(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function displayValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return "Unavailable";
  }
}

export function CondoDetailPage({ staffMode = false }: { staffMode?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [listing, setListing] = useState<CondoListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const successMessage =
    typeof (location.state as { successMessage?: unknown } | null)
      ?.successMessage === "string"
      ? (location.state as { successMessage: string }).successMessage
      : null;
 
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => {
        setLoading(true);
        setError(null);
        setListing(null);
        return fetchCondo(
          id,
          controller.signal,
          staffMode,
        );
      })
      .then(setListing)
      .catch((caught: unknown) => {
        if (!isAbortError(caught))
          setError(
            caught instanceof ApiError
              ? caught
              : new ApiError("Unable to load this listing."),
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, staffMode]);

  // Old staff bookmarks used /condos/:id. Only retry a public 404 in the
  // protected workspace; public requests never carry staff scope.
  useEffect(() => {
    if (!staffMode && error?.status === 404 && user && !user.mustChangePassword && id) {
      navigate(`/staff/condos/${encodeURIComponent(id)}`, { replace: true });
    }
  }, [error, id, navigate, staffMode, user]);

  const backButton = (
    <Button
      component={RouterLink}
      to={staffMode ? "/staff/inventory" : "/condos"}
      sx={{ alignSelf: "flex-start" }}
    >
      ← Back to {staffMode ? "inventory" : "listings"}
    </Button>
  );
const mapsUrl = safeHttpsUrl(listing?.googleMapsUrl);
  const Layout = staffMode ? AppShell : PublicLayout;
  return (
    <Layout>
      <Container component={staffMode ? 'div' : 'main'} maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        {backButton}
        {loading ? <LoadingState label="Loading listing…" /> : null}
        {!loading && error?.status === 404 ? (
          <Stack spacing={2} sx={{ mt: 5, maxWidth: 600 }}>
            <Typography variant="h4" component="h1">
              Listing not found
            </Typography>
            <Typography color="text.secondary">
              The condo with ID “{id}” may have been removed or the link may be
              incorrect.
            </Typography>
            {backButton}
          </Stack>
        ) : null}
        {!loading && error && error.status !== 404 ? (
          <Box sx={{ mt: 3 }}>
            <ErrorState message={error.message} onRetry={() => navigate(0)} />
          </Box>
        ) : null}
        {!loading && !error && listing ? (
          <Stack spacing={3} sx={{ mt: 3 }}>
            <Box>
              <Typography
                variant="overline"
                color="primary.main"
                sx={{ fontWeight: 700, letterSpacing: "0.12em" }}
              >
                {listing.propertyCode}
              </Typography>
              <Typography
                variant="h3"
                component="h1"
                sx={{
                  fontSize: { xs: "2rem", sm: "3rem" },
                  letterSpacing: "-0.04em",
                }}
              >
                {listing.condoName}
              </Typography>
              <Typography
                variant="h5"
                color="secondary.main"
                sx={{ mt: 1, fontWeight: 700 }}
              >
                {formatPrice(listing.price)}
              </Typography>
              {staffMode && listing.status ? (
                <Chip
                  label={listing.status}
                  color={
                    listing.status === "published"
                      ? "success"
                      : listing.status === "draft"
                        ? "default"
                        : "warning"
                  }
                  sx={{ mt: 1 }}
                />
              ) : null}
              {mapsUrl ? (
                <Button
                  component="a"
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ mt: 1, display: "flex", width: "fit-content" }}
                >
                  Click to view on Google Maps 
                </Button>
              ) : null}
              {staffMode ? (
                <Button
                  component={RouterLink}
                  to={`/condos/${encodeURIComponent(listing.id)}/edit`}
                  sx={{ mt: 1, display: "flex", width: "fit-content" }}
                >
                  Edit listing
                </Button>
              ) : null}
            </Box>
            <Grid container spacing={2}>
              {(
                [
                  ["Bedrooms", listing.bedrooms],
                  ["Bathrooms", listing.bathrooms],
                  ["Size", `${listing.size.toLocaleString()} m²`],
                  ...(staffMode ? [["Owner", listing.ownerName] as const] : []),
                ] as const
              ).map(([label, value]) => (
                <Grid key={label} size={{ xs: 6, sm: 3 }}>
                  <Card sx={{ height: "100%" }}>
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography variant="h6" sx={{ mt: 0.5 }}>
                        {value}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
            {typeof listing.latitude === "number" &&
            typeof listing.longitude === "number" ? (
              <Box
                component="section"
                aria-label="Condo location"
                sx={{ width: "100%" }}
              >
                <Typography variant="h5" sx={{ mb: 1.5 }}>
                  Location
                </Typography>
                <Box
                  component="iframe"
                  title={`Map showing ${listing.condoName}`}
                  src={openStreetMapEmbedUrl(
                    listing.latitude,
                    listing.longitude,
                  )}
                  sandbox="allow-scripts allow-same-origin"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  sx={{
                    display: "block",
                    width: "100%",
                    height: { xs: 280, md: 380 },
                    border: 0,
                    borderRadius: 1,
                  }}
                />
              </Box>
            ) : null}
            {listing.photos?.length ? (
              <Box component="section" aria-label="Condo photos">
                <Typography variant="h5" sx={{ mb: 1.5 }}>
                  Photos
                </Typography>
                <Grid container spacing={1.5}>
                  {listing.photos.map((photo, index) => (
                    <Grid
                      key={photo.id}
                      size={{
                        xs: 12,
                        sm: index === 0 ? 12 : 6,
                        md: index === 0 ? 8 : 4,
                      }}
                    >
                      <CondoPhotoImage
                        url={photo.url}
                        alt={`${listing.condoName} photo ${index + 1}`}
                        sx={{
                          width: "100%",
                          aspectRatio: index === 0 ? "16 / 9" : "4 / 3",
                          borderRadius: 1,
                        }}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Box>
            ) : null}
            {staffMode ? <Card>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Typography variant="h6" gutterBottom>
                  Contact channels
                </Typography>
                <Divider sx={{ mb: 2 }} />
                {Object.keys(listing.contactChannels).length ? (
                  <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                    {Object.entries(listing.contactChannels).map(
                      ([channel, value]) => (
                        <Chip
                          key={channel}
                          label={`${channel}: ${value}`}
                          variant="outlined"
                        />
                      ),
                    )}
                  </Stack>
                ) : (
                  <Typography color="text.secondary">
                    No contact channels provided.
                  </Typography>
                )}
              </CardContent>
            </Card> : null}
            <Card>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Typography variant="h6" gutterBottom>
                  Additional details
                </Typography>
                <Divider sx={{ mb: 2 }} />
                {Object.keys(listing.details).length ? (
                  <Stack spacing={1.5}>
                    {Object.entries(listing.details).map(([key, value]) => (
                      <Box
                        key={key}
                        sx={{
                          display: "flex",
                          gap: 2,
                          justifyContent: "space-between",
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          pb: 1,
                        }}
                      >
                        <Typography sx={{ fontWeight: 600 }}>{key}</Typography>
                        <Typography
                          color="text.secondary"
                          sx={{ textAlign: "right", overflowWrap: "anywhere" }}
                        >
                          {displayValue(value)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary">
                    No additional details provided.
                  </Typography>
                )}
              </CardContent>
            </Card>
            <Typography variant="caption" color="text.secondary">
              Added {formatDate(listing.createdAt)} · Updated{" "}
              {formatDate(listing.updatedAt)}
            </Typography>
          </Stack>
        ) : null}
      </Container>
      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={5000}
        onClose={() =>
          navigate(location.pathname, { replace: true, state: null })
        }
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() =>
            navigate(location.pathname, { replace: true, state: null })
          }
        >
          {successMessage}
        </Alert>
      </Snackbar>
    </Layout>
  );
}
