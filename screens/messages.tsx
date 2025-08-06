import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useRoute, useNavigation } from "@react-navigation/native";
import { useUser } from "../components/userContext";
import { FETCH_MESSAGE_URL, SEND_MESSAGE_URL } from "@env";

interface Message {
  contact_name: string | null;
  created_at: string;
  is_read: number | null;
  message_body: string;
  sent_from: string;
  sent_to: string;
}

interface ParsedMessage {
  id: string;
  sender: string;
  message: string;
  sent_at: string;
  sent_from: string;
  sent_to: string;
}

export default function MessagesScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { conversationId, contactName } = route.params as {
    conversationId: string | number;
    contactName: string;
  };
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const { user } = useUser();

  // Function to parse and transform message data
  const parseMessages = (rawMessages: Message[]): ParsedMessage[] => {
    return rawMessages.map((msg, index) => {
      // Determine if the message was sent by the current user
      const isFromCurrentUser = msg.sent_from === user?.number;

      // Format the timestamp
      const formattedTime = new Date(msg.created_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      return {
        id: `${msg.created_at}-${index}`, // Create unique ID
        sender: isFromCurrentUser ? "You" : msg.contact_name || msg.sent_from,
        message: msg.message_body,
        sent_at: formattedTime,
        sent_from: msg.sent_from,
        sent_to: msg.sent_to,
      };
    });
  };

  // Function to filter messages for the current conversation
  const filterMessagesForConversation = (
    allMessages: ParsedMessage[],
    conversationId: string | number
  ): ParsedMessage[] => {
    const conversationIdStr = conversationId.toString();
    const userNumber = user?.number;

    return allMessages.filter((msg) => {
      // Message is part of this conversation if:
      // 1. Current user sent to conversationId, OR
      // 2. ConversationId sent to current user
      return (
        (msg.sent_from === userNumber && msg.sent_to === conversationIdStr) ||
        (msg.sent_from === conversationIdStr && msg.sent_to === userNumber)
      );
    });
  };

  useEffect(() => {
    const fetchMessages = async () => {
      setLoading(true);
      setError("");
      try {
        // Now we fetch ALL messages for the current user's phone number
        const response = await fetch(FETCH_MESSAGE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: user?.number, // Use current user's number instead of conversationId
          }),
        });
        const result = await response.json();

        if (response.status === 200) {
          // Handle different response structures
          let rawMessages: Message[] = [];

          if (Array.isArray(result)) {
            rawMessages = result;
          } else if (result.messages && Array.isArray(result.messages)) {
            rawMessages = result.messages;
          } else if (result.data && Array.isArray(result.data)) {
            rawMessages = result.data;
          }

          // Parse all messages
          const allParsedMessages = parseMessages(rawMessages).sort(
            (a, b) =>
              new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()
          );

          // Filter messages for this specific conversation
          const conversationMessages = filterMessagesForConversation(
            allParsedMessages,
            conversationId
          );

          setMessages(conversationMessages);
        } else {
          setError(result.error || "Failed to load messages.");
        }
      } catch (e: any) {
        console.error("Error fetching messages:", e);
        setError(e?.message ? String(e.message) : String(e));
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [conversationId, user?.number]);

  const handleSend = async () => {
    if (!input.trim()) return;
    setSending(true);
    try {
      const response = await fetch(SEND_MESSAGE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sent_to: conversationId,
          sent_from: user?.number,
          message: input,
        }),
      });

      // Read the response as text first
      const text = await response.text();
      let result;
      try {
        result = text ? JSON.parse(text) : {};
      } catch (e) {
        console.error("Response is not valid JSON:", text);
        throw new Error("Server returned invalid JSON.");
      }

      if (response.ok) {
        // Add the new message to the list
        const newMessage: ParsedMessage = {
          id: `${new Date().toISOString()}-new`,
          sender: "You",
          message: input,
          sent_at: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          sent_from: user?.number || "",
          sent_to: conversationId.toString(),
        };

        setMessages((prev) => [...prev, newMessage]);
        setInput("");
      } else {
        alert(result.error || "Failed to send message.");
      }
    } catch (e: any) {
      console.error("Error sending message:", e);
      alert(e?.message ? String(e.message) : String(e));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: "#d32f2f", textAlign: "center", padding: 20 }}>
          {error}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => window.location.reload()}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.contactName}>{contactName}</Text>
          <Text style={styles.contactNumber}>{conversationId}</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No messages yet</Text>
          <Text style={styles.emptyStateSubtext}>Start the conversation!</Text>
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item, idx) => item.id || String(idx)}
          renderItem={({ item }) => (
            <View
              style={[
                styles.messageContainer,
                item.sender === "You"
                  ? styles.sentContainer
                  : styles.receivedContainer,
              ]}
            >
              <View
                style={[
                  styles.messageBubble,
                  item.sender === "You" ? styles.sent : styles.received,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    item.sender === "You"
                      ? styles.sentText
                      : styles.receivedText,
                  ]}
                >
                  {item.message}
                </Text>
                <Text
                  style={[
                    styles.messageMeta,
                    item.sender === "You"
                      ? styles.sentMeta
                      : styles.receivedMeta,
                  ]}
                >
                  {item.sender} · {item.sent_at}
                </Text>
              </View>
            </View>
          )}
          contentContainerStyle={{ padding: 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          value={input}
          onChangeText={setInput}
          multiline
          numberOfLines={1}
          onSubmitEditing={handleSend}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.sendButton, sending && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={sending}
        >
          <Text style={styles.sendButtonText}>{sending ? "..." : "Send"}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  backButtonText: {
    fontSize: 24,
    color: "#2563eb",
    fontWeight: "bold",
  },
  headerInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  contactNumber: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  headerSpacer: {
    width: 40,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  retryButton: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 16,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
  },
  messageContainer: {
    width: "100%",
    marginBottom: 10,
  },
  sentContainer: {
    alignItems: "flex-end",
  },
  receivedContainer: {
    alignItems: "flex-start",
  },
  messageBubble: {
    borderRadius: 16,
    padding: 12,
    maxWidth: "85%",
    minWidth: 60,
  },
  sent: {
    backgroundColor: "#2563eb",
  },
  received: {
    backgroundColor: "#e9ecef",
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  sentText: {
    color: "#fff",
  },
  receivedText: {
    color: "#222",
  },
  messageMeta: {
    fontSize: 12,
    marginTop: 4,
    opacity: 0.7,
    textAlign: "left",
  },
  sentMeta: {
    color: "#e6f2ff",
  },
  receivedMeta: {
    color: "#666",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    paddingBottom: 20,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderColor: "#e0e0e0",
  },
  input: {
    flex: 1,
    backgroundColor: "#f4f6fb",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    maxHeight: 100,
    textAlignVertical: "top",
  },
  sendButton: {
    backgroundColor: "#2563eb",
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: {
    backgroundColor: "#94a3b8",
  },
  sendButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
