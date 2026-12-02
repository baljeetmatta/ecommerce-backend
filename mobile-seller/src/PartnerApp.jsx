import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import PartnerAccess from "@/components/PartnerAccess";
import PartnerWorkspace from "@/components/PartnerWorkspace";
import StartupScreen from "@/components/StartupScreen";
import RolePicker from "@/components/RolePicker";
import { authStorage, api, setApiToken } from "@/lib/api";
import { colors, PartnerTheme, resellerColors } from "@/theme";

export default function PartnerApp() {
  const [role, setRole] = useState(null);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [showStartup, setShowStartup] = useState(true);
  const completeStartup = useCallback(() => setShowStartup(false), []);
  const [sessionMessage, setSessionMessage] = useState("");

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const [savedRole, savedToken, savedUser] = await Promise.all([
          authStorage.getRole(),
          authStorage.loadToken(),
          authStorage.getUser(),
        ]);
        if (!active) return;
        if (savedRole && savedToken) {
          setApiToken(savedToken);
          const current = await api.me(savedRole);
          if (!active) return;
          const account = savedRole === "seller" ? current.seller : current;
          setRole(savedRole);
          setToken(savedToken);
          setUser(account || savedUser);
        }
      } catch {
        if (active) {
          await authStorage.clear();
          setApiToken(null);
          setSessionMessage("Your saved session expired. Please sign in again.");
        }
      } finally {
        if (active) setRestoring(false);
      }
    };
    restore();
    return () => { active = false; };
  }, []);

  const authenticated = async (accountRole, accessToken, account) => {
    if (!accountRole || !accessToken || !account) throw new Error("The server did not return valid account details.");
    setApiToken(accessToken);
    try {
      await authStorage.save(accountRole, accessToken, account);
    } catch (error) {
      setApiToken(null);
      throw new Error(`Could not securely save your session: ${error.message}`);
    }
    setRole(accountRole);
    setToken(accessToken);
    setUser(account);
    setSessionMessage("");
  };
  const logout = useCallback(async () => {
    setApiToken(null);
    setRole(null);
    setToken(null);
    setUser(null);
    setSessionMessage("");
    await authStorage.clear();
  }, []);

  if (showStartup) return <StartupScreen onComplete={completeStartup} />;
  if (restoring) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /><Text style={styles.loadingText}>Opening partner workspace…</Text></View>;
  }
  if (!role) return <RolePicker message={sessionMessage} onChoose={(nextRole) => { setRole(nextRole); }} />;
  return (
    <PartnerTheme.Provider value={role === "reseller" ? resellerColors : colors}>
      {token && user
        ? <PartnerWorkspace role={role} token={token} user={user} onLogout={logout} onUserChange={setUser} />
        : <PartnerAccess key={role} role={role} onBack={() => { setRole(null); setSessionMessage(""); }} onAuthenticated={authenticated} initialError={sessionMessage} />}
    </PartnerTheme.Provider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center", gap: 13 },
  loadingText: { color: colors.muted, fontWeight: "700" },
});
