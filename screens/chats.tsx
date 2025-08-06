import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Image,
  Alert,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import NewChatModal from "../components/newChatModal";
import { useUser } from "../components/userContext";
import { usePollingWithMessageComparison } from "../hooks/usePolling";
import { FETCH_CHATS_URL } from "@env";

export type RootStackParamList = {
  Chats: undefined;
  Messages: { conversationId: number; contactName: string };
  Contacts: undefined;
};

interface Chat {
  name: string;
  message: string;
  number: string;
  sender: string;
}

interface ApiChatResponse {
  contact_name: string;
  message_body: string;
  message_sent_from: string;
}

interface ApiNoneResponse {
  message: string;
}

export default function ChatsScreen() {
  const [search, setSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newMessageCount, setNewMessageCount] = useState(0);

  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList, "Chats">>();

  const { user } = useUser();

  const handleNewMessage = useCallback(
    (chat: Chat) => {
      if (!chat || !chat.name || !chat.message) {
        console.warn("Invalid chat object in handleNewMessage:", chat);
        return;
      }

      console.log("New message received:", chat);
      setNewMessageCount((prev) => prev + 1);

      try {
        const messagePreview =
          chat.message.length > 50
            ? `${chat.message.substring(0, 50)}...`
            : chat.message;

        Alert.alert("New Message", `${chat.name}: ${messagePreview}`, [
          {
            text: "View",
            onPress: () => {
              try {
                const conversationId = parseInt(chat.number);
                if (isNaN(conversationId)) {
                  console.error("Invalid conversation ID:", chat.number);
                  return;
                }
                navigation.navigate("Messages", {
                  conversationId,
                  contactName: chat.name,
                });
              } catch (error) {
                console.error("Error navigating to messages:", error);
              }
            },
          },
          { text: "Later", style: "cancel" },
        ]);
      } catch (error) {
        console.error("Error showing notification:", error);
      }

      fetchChats();
    },
    [navigation]
  );

  const {
    startPolling,
    stopPolling,
    fetchAndCompareChats,
    clearPreviousChats,
    isPollingActive,
  } = usePollingWithMessageComparison(handleNewMessage, 30000);

  const fetchChats = useCallback(async () => {
    if (!user?.number) {
      setError("No user number available");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(FETCH_CHATS_URL, {
        method: "POST",
        headers: { "Content-type": "application/json" },
        body: JSON.stringify({ phone: user.number }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!Array.isArray(result)) {
        throw new Error("Invalid response format");
      }

      let parsedChats: Chat[] = [];

      // Check if it's the "no conversations" response
      // Handle both possible formats: {message: "none"} or {message_body: "none"}
      if (result.length === 1) {
        const firstItem = result[0];
        const isNoneMessage =
          firstItem?.message === "none" ||
          firstItem?.message_body === "none" ||
          (Object.keys(firstItem).length === 1 && firstItem.message === "none");

        if (isNoneMessage) {
          console.log("No new messages in last 48 hours");
          parsedChats = [];
        } else {
          // Process as normal chat data
          parsedChats = result
            .filter((chat: ApiChatResponse) => {
              return (
                chat &&
                typeof chat.contact_name === "string" &&
                typeof chat.message_body === "string" &&
                typeof chat.message_sent_from === "string" &&
                chat.message_body !== "none" // Extra safety check
              );
            })
            .map((chat: ApiChatResponse) => ({
              name: chat.contact_name.trim() || "Unknown Contact",
              message: chat.message_body.trim() || "",
              number: chat.message_sent_from.trim(),
              sender:
                chat.message_sent_from === user.number
                  ? "You"
                  : chat.contact_name,
            }))
            .filter((chat) => chat.number);
        }
      } else if (result.length === 0) {
        // Handle empty array response
        console.log("Empty response - no conversations");
        parsedChats = [];
      } else {
        // Multiple items - process as normal chat data
        parsedChats = result
          .filter((chat: ApiChatResponse) => {
            return (
              chat &&
              typeof chat.contact_name === "string" &&
              typeof chat.message_body === "string" &&
              typeof chat.message_sent_from === "string" &&
              chat.message_body !== "none" // Extra safety check
            );
          })
          .map((chat: ApiChatResponse) => ({
            name: chat.contact_name.trim() || "Unknown Contact",
            message: chat.message_body.trim() || "",
            number: chat.message_sent_from.trim(),
            sender:
              chat.message_sent_from === user.number
                ? "You"
                : chat.contact_name,
          }))
          .filter((chat) => chat.number);
      }

      console.log(`Parsed ${parsedChats.length} chats from API response`);
      setChats(parsedChats);
    } catch (e: any) {
      if (e.name === "AbortError") {
        setError("Request timed out");
      } else {
        const errorMessage = e?.message
          ? String(e.message)
          : "Unknown error occurred";
        setError(errorMessage);
        console.error("Fetch error:", e);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.number]);

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  useEffect(() => {
    if (user?.number) {
      clearPreviousChats();
    }
  }, [user?.number, clearPreviousChats]);

  useFocusEffect(
    useCallback(() => {
      setNewMessageCount(0);
      fetchChats();
    }, [fetchChats])
  );

  const filteredConversations = React.useMemo(() => {
    if (!search.trim()) return chats;

    const searchLower = search.toLowerCase();
    return chats.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(searchLower) ||
        (c.message || "").toLowerCase().includes(searchLower)
    );
  }, [chats, search]);

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateTitle}>No Recent Chats</Text>
      <Text style={styles.emptyStateSubtitle}>
        No new messages in the last 48 hours. Start a new conversation to see
        your chats here.
      </Text>
      <TouchableOpacity
        style={styles.emptyStateButton}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.emptyStateButtonText}>Start New Chat</Text>
      </TouchableOpacity>
    </View>
  );

  const renderNoSearchResults = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateTitle}>No Results Found</Text>
      <Text style={styles.emptyStateSubtitle}>
        Try adjusting your search terms
      </Text>
    </View>
  );

  const handleChatPress = useCallback(
    (item: Chat) => {
      try {
        const conversationId = parseInt(item.number);
        if (isNaN(conversationId)) {
          console.error("Invalid conversation ID:", item.number);
          Alert.alert("Error", "Invalid conversation ID");
          return;
        }

        navigation.navigate("Messages", {
          conversationId,
          contactName: item.name || "Unknown Contact",
        });
      } catch (error) {
        console.error("Error navigating to messages:", error);
        Alert.alert("Error", "Could not open conversation");
      }
    },
    [navigation]
  );

  const renderChatItem = ({ item }: { item: Chat }) => (
    <TouchableOpacity
      style={styles.convoItem}
      onPress={() => handleChatPress(item)}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.convoName}>{item.name || "Unknown Contact"}</Text>
        <Text style={styles.convoLastMsg} numberOfLines={1}>
          {item.message || "No message"}
        </Text>
      </View>
      <View style={styles.rightCol}>
        {item.sender !== "You" && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadBadgeText}>•</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const keyExtractor = useCallback((item: Chat, index: number) => {
    return item.number?.toString() || `chat-${index}`;
  }, []);

  return (
    <View style={styles.container}>
      <Image
        source={{
          uri: "https://www.applicationbank.com/timeboss/assets/img/logos/logoo.png",
        }}
        style={styles.logoImg}
        resizeMode="contain"
      />

      {newMessageCount > 0 && (
        <View style={styles.newMessageIndicator}>
          <Text style={styles.newMessageText}>
            {newMessageCount} new message{newMessageCount > 1 ? "s" : ""}
          </Text>
        </View>
      )}

      {__DEV__ && (
        <View style={styles.debugInfo}>
          <Text style={styles.debugText}>
            Polling: {isPollingActive() ? "Active" : "Inactive"}
          </Text>
          <Text style={styles.debugText}>Chats: {chats.length}</Text>
        </View>
      )}

      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.searchBar}
          value={search}
          onChangeText={setSearch}
          placeholder="Search..."
          placeholderTextColor="#888"
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <Text style={styles.loadingText}>Loading chats...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>Error: {error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchChats()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={keyExtractor}
          renderItem={renderChatItem}
          contentContainerStyle={{ paddingBottom: 80 }}
          ListEmptyComponent={
            search.length > 0 ? renderNoSearchResults : renderEmptyState
          }
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          windowSize={10}
        />
      )}

      <TouchableOpacity
        style={styles.contactsBtn}
        onPress={() => navigation.navigate("Contacts")}
      >
        <Text style={styles.contactsBtnText}>Contacts</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.newChatBtn}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.newChatBtnText}>+ New Chat</Text>
      </TouchableOpacity>

      <NewChatModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    paddingTop: 40,
    paddingHorizontal: 0,
  },
  logoImg: {
    width: 180,
    height: 60,
    alignSelf: "center",
    marginBottom: 8,
  },
  newMessageIndicator: {
    backgroundColor: "#dc3545",
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
  },
  newMessageText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
  },
  debugInfo: {
    backgroundColor: "#333",
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 4,
  },
  debugText: {
    color: "#fff",
    fontSize: 12,
    textAlign: "center",
  },
  searchBarContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  searchBar: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    paddingHorizontal: 16,
    height: 40,
    color: "#333",
  },
  convoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5e5",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  convoName: {
    fontWeight: "bold",
    fontSize: 16,
    marginBottom: 2,
  },
  convoLastMsg: {
    color: "#888",
    fontSize: 13,
  },
  rightCol: {
    alignItems: "flex-end",
    marginLeft: 12,
  },
  unreadBadge: {
    backgroundColor: "#dc3545",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-end",
  },
  unreadBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  contactsBtn: {
    position: "absolute",
    left: 24,
    bottom: 32,
    backgroundColor: "#219aff",
    borderRadius: 30,
    paddingHorizontal: 24,
    paddingVertical: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  contactsBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  newChatBtn: {
    position: "absolute",
    right: 24,
    bottom: 32,
    backgroundColor: "#219aff",
    borderRadius: 30,
    paddingHorizontal: 24,
    paddingVertical: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  newChatBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#666",
  },
  errorText: {
    fontSize: 16,
    color: "#dc3545",
    textAlign: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: "#219aff",
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 12,
    textAlign: "center",
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  emptyStateButton: {
    backgroundColor: "#219aff",
    borderRadius: 25,
    paddingHorizontal: 32,
    paddingVertical: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  emptyStateButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
