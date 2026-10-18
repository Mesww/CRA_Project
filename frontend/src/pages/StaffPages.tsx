import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  Link as RouterLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  changePassword,
  createModerator,
  createTemplate,
  deleteTemplate,
  fetchModerators,
  fetchTemplates,
  resetModeratorPassword,
  updateModerator,
  updateTemplate,
} from "../api/client";
import type { ModeratorAccount, PostTemplate } from "../api/types";
import { ApiError } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { AppShell } from "../components/AppShell";

function errorText(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "The request could not be completed.";
}
export function RequireStaff({
  children,
  admin = false,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready)
    return (
      <AppShell>
        <Container sx={{ py: 5 }}>Checking staff session…</Container>
      </AppShell>
    );
  if (!user)
    return (
      <Navigate to="/staff/login" replace state={{ from: location.pathname }} />
    );
  if (user.mustChangePassword && location.pathname !== "/staff/change-password")
    return <Navigate to="/staff/change-password" replace />;
  if (admin && user.role !== "admin") return <Navigate to="/staff" replace />;
  return <>{children}</>;
}
export function LoginPage() {
  const { user, ready, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (ready && user)
      navigate(user.mustChangePassword ? "/staff/change-password" : "/staff", {
        replace: true,
      });
  }, [ready, user, navigate]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(username, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? "/staff", { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AppShell>
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Card>
          <CardContent>
            <Stack component="form" onSubmit={submit} spacing={2}>
              <Typography variant="h4">Staff sign in</Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
              <Button component={RouterLink} to="/condos">
                Return to public listings
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </AppShell>
  );
}
export function ChangePasswordPage() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      window.sessionStorage.setItem("condo_staff_token", result.token);
      await refresh();
      navigate("/staff", { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AppShell>
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Card>
          <CardContent>
            <Stack component="form" onSubmit={submit} spacing={2}>
              <Typography variant="h4">Change your password</Typography>
              <Typography color="text.secondary">
                {user?.mustChangePassword
                  ? "Your temporary password must be replaced before continuing."
                  : "Choose a new password for your account."}
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrent(e.target.value)}
                required
              />
              <TextField
                label="New password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNext(e.target.value)}
                slotProps={{ htmlInput: { minLength: 12 } }}
                helperText="Use at least 12 characters."
                required
              />
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? "Saving…" : "Change password"}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </AppShell>
  );
}
export function StaffWorkspacePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<PostTemplate[]>([]);
  const [accounts, setAccounts] = useState<ModeratorAccount[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [templateKey, setTemplateKey] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [templateLocale, setTemplateLocale] = useState("th");
  const [templateContent, setTemplateContent] = useState("");
  const [username, setUsername] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const reload = useCallback(async () => {
    try {
      setTemplates(await fetchTemplates());
      if (user?.role === "admin") setAccounts(await fetchModerators());
    } catch (e) {
      setError(errorText(e));
    }
  }, [user]);
  useEffect(() => {
    void Promise.resolve().then(() => reload());
  }, [reload]);
  const saveTemplate = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const item = {
        key: templateKey,
        name: templateName,
        locale: templateLocale,
        content: templateContent,
      };
      const saved = templateId
        ? await updateTemplate(templateId, {
            name: templateName,
            locale: templateLocale,
            content: templateContent,
          })
        : await createTemplate(item);
      setTemplateId(saved.id);
      setMessage("Template saved.");
      await reload();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const editTemplate = (item: PostTemplate) => {
    setTemplateId(item.id);
    setTemplateKey(item.key);
    setTemplateName(item.name);
    setTemplateLocale(item.locale);
    setTemplateContent(item.content);
  };
  const makeModerator = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      await createModerator(username, temporaryPassword);
      setUsername("");
      setTemporaryPassword("");
      setMessage("Moderator created. Share the temporary password securely.");
      await reload();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const resetPassword = async (account: ModeratorAccount) => {
    const value = window.prompt(`Temporary password for ${account.username}`);
    if (!value) return;
    try {
      await resetModeratorPassword(account.id, value);
      setMessage(
        "Temporary password set. The moderator must change it at next sign in.",
      );
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <AppShell>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack spacing={3}>
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 2,
            }}
          >
            <BoxTitle
              username={user?.username ?? ""}
              role={user?.role ?? "moderator"}
            />
            <Stack direction="row" sx={{ flexWrap: "wrap" }}>
              <Button component={RouterLink} to="/staff/inventory">
                Inventory
              </Button>
              <Button component={RouterLink} to="/condos/new">
                New listing
              </Button>
              {user?.role === "moderator" && (
                <Button onClick={() => navigate("/staff/change-password")}>
                  Change password
                </Button>
              )}
              <Button
                onClick={() => void signOut().then(() => navigate("/condos"))}
              >
                Sign out
              </Button>
            </Stack>
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          {message && (
            <Alert severity="success" onClose={() => setMessage("")}>
              {message}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Card>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Typography variant="h5">Post templates</Typography>
                    {templates.map((item) => (
                      <Stack
                        key={item.id}
                        direction="row"
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography>
                          {item.name} · {item.key}
                        </Typography>
                        <Stack direction="row">
                          <Button onClick={() => editTemplate(item)}>
                            Edit
                          </Button>
                          {item.key !== "standard-listing" && (
                            <Button
                              color="error"
                              onClick={() =>
                                void deleteTemplate(item.id)
                                  .then(reload)
                                  .catch((e) => setError(errorText(e)))
                              }
                            >
                              Delete
                            </Button>
                          )}
                        </Stack>
                      </Stack>
                    ))}
                    <Stack component="form" onSubmit={saveTemplate} spacing={1}>
                      <Typography variant="h6">
                        {templateId ? "Edit template" : "New template"}
                      </Typography>
                      <TextField
                        label="Key"
                        value={templateKey}
                        onChange={(e) => setTemplateKey(e.target.value)}
                        required
                        disabled={Boolean(templateId)}
                      />
                      <TextField
                        label="Name"
                        value={templateName}
                        onChange={(e) => setTemplateName(e.target.value)}
                        required
                      />
                      <TextField
                        label="Locale"
                        value={templateLocale}
                        onChange={(e) => setTemplateLocale(e.target.value)}
                        required
                      />
                      <TextField
                        label="Content"
                        value={templateContent}
                        onChange={(e) => setTemplateContent(e.target.value)}
                        multiline
                        minRows={6}
                        required
                      />
                      <Stack direction="row">
                        <Button type="submit" variant="contained">
                          Save template
                        </Button>
                        <Button
                          onClick={() => {
                            setTemplateId("");
                            setTemplateKey("");
                            setTemplateName("");
                            setTemplateLocale("th");
                            setTemplateContent("");
                          }}
                        >
                          Clear
                        </Button>
                      </Stack>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Card>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Typography variant="h5">Moderator accounts</Typography>
                    {user?.role === "admin" ? (
                      <>
                        <Stack
                          component="form"
                          onSubmit={makeModerator}
                          spacing={1}
                        >
                          <TextField
                            label="Username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                          />
                          <TextField
                            label="Temporary password"
                            type="password"
                            value={temporaryPassword}
                            onChange={(e) =>
                              setTemporaryPassword(e.target.value)
                            }
                            required
                          />
                          <Button type="submit" variant="contained">
                            Create moderator
                          </Button>
                        </Stack>
                        {accounts.map((account) => (
                          <Stack
                            key={account.id}
                            direction="row"
                            sx={{
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <Typography>
                              {account.username} ·{" "}
                              {account.active ? "Active" : "Inactive"}
                              {account.mustChangePassword
                                ? " · Password change required"
                                : ""}
                            </Typography>
                            <Stack direction="row">
                              <Button
                                onClick={() => {
                                  const value = window.prompt(
                                    "New username",
                                    account.username,
                                  );
                                  if (value?.trim())
                                    void updateModerator(account.id, {
                                      username: value.trim(),
                                    })
                                      .then(reload)
                                      .catch((e) => setError(errorText(e)));
                                }}
                              >
                                Rename
                              </Button>
                              <Button
                                onClick={() =>
                                  void updateModerator(account.id, {
                                    active: !account.active,
                                  })
                                    .then(reload)
                                    .catch((e) => setError(errorText(e)))
                                }
                              >
                                {account.active ? "Deactivate" : "Reactivate"}
                              </Button>
                              <Button
                                onClick={() => void resetPassword(account)}
                              >
                                Reset password
                              </Button>
                            </Stack>
                          </Stack>
                        ))}
                      </>
                    ) : (
                      <Typography color="text.secondary">
                        Moderator account management is available to admins.
                      </Typography>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Stack>
      </Container>
    </AppShell>
  );
}
function BoxTitle({ username, role }: { username: string; role: string }) {
  return (
    <Stack>
      <Typography variant="overline" color="primary">
        STAFF WORKSPACE
      </Typography>
      <Typography variant="h4">
        Signed in as {username} ({role})
      </Typography>
    </Stack>
  );
}
