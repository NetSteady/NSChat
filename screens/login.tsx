import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useUser } from "../components/userContext";
import { User } from "../types/User";
import { USER_SIGN_IN_URL } from "@env";

export type AuthStackParamList = {
  Chats: undefined;
  SignUp: undefined;
};

export default function LoginScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { setUser } = useUser();

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const response = await fetch(USER_SIGN_IN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();
      if (response.status === 200 && result.success) {
        const userInfo: User = {
          username: username,
          number: result.phone,
        };

        setUser(userInfo);

        navigation.navigate("Chats");
      } else {
        setError(result.error || "Wrong username and/or password.");
      }
    } catch (e: any) {
      setError(e?.message ? String(e.message) : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={{
          uri: "https://applicationbank.com/timeboss/assets/img/logos/logoo.png",
        }}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>Sign In to Messaging</Text>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />
      </View>
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />
      </View>
      <TouchableOpacity
        style={[styles.signInButton, loading && { opacity: 0.7 }]}
        onPress={handleLogin}
        disabled={loading}
      >
        <Text style={styles.signInButtonText}>
          {loading ? "Signing In..." : "Sign In"}
        </Text>
      </TouchableOpacity>
      <Text style={styles.bottomText}>
        Don't have an account?{" "}
        <Text style={styles.link} onPress={() => navigation.navigate("SignUp")}>
          Sign Up
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 48,
    backgroundColor: "#f8f9fa",
    flex: 1,
    alignItems: "center",
  },
  logo: {
    width: 180,
    height: 80,
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 22,
    textAlign: "center",
  },
  inputGroup: {
    width: "100%",
    marginBottom: 16,
  },
  label: {
    marginBottom: 6,
    fontWeight: "500",
    color: "#222",
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  signInButton: {
    backgroundColor: "#2563eb",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
  },
  signInButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 17,
  },
  bottomText: {
    marginTop: 18,
    color: "#888",
    fontSize: 14,
    textAlign: "center",
  },
  link: {
    color: "#2563eb",
    fontWeight: "bold",
  },
  errorText: {
    color: "#d32f2f",
    marginBottom: 10,
    textAlign: "center",
  },
});
