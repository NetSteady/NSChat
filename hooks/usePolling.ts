import { useEffect, useRef, useCallback } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useUser } from "../components/userContext";
import { FETCH_CHATS_URL } from "@env";

interface Chat {
  name: string;
  message: string;
  number: string;
  sender: string;
}

interface PreviousChat {
  number: string;
  lastMessage: string;
  lastSender: string;
}

interface ApiChatResponse {
  contact_name: string;
  message_body: string;
  message_sent_from: string;
}

interface ApiNoneResponse {
  message: string;
}

export const usePollingWithMessageComparison = (
  onNewMessage: (chat: Chat) => void,
  interval: number = 30000
) => {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const previousChatsRef = useRef<Map<string, PreviousChat>>(new Map());
  const isPollingActiveRef = useRef<boolean>(false);
  const { user } = useUser();

  const fetchAndCompareChats = useCallback(async () => {
    if (!user?.number) {
      console.log("❌ Polling: No user number available");
      return;
    }

    if (!isPollingActiveRef.current) {
      console.log("❌ Polling: Not active, skipping fetch");
      return;
    }

    console.log("🔄 Polling: Fetching chats for comparison...");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(FETCH_CHATS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: user.number }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.error(`❌ Polling HTTP error! status: ${response.status}`);
        return;
      }

      const result = await response.json();
      console.log("📨 Polling response received:", result);

      if (!Array.isArray(result)) {
        console.warn("❌ Polling: Invalid response format:", result);
        return;
      }

      // Handle "no conversations" response with improved detection
      if (result.length === 1) {
        const firstItem = result[0];
        const isNoneMessage =
          firstItem?.message === "none" ||
          firstItem?.message_body === "none" ||
          (Object.keys(firstItem).length === 1 && firstItem.message === "none");

        if (isNoneMessage) {
          console.log("📭 Polling: No new messages in last 48 hours");
          return;
        }
      }

      if (result.length === 0) {
        console.log("📭 Polling: Empty response - no conversations");
        return;
      }

      // Transform the data
      const currentChats: Chat[] = result
        .filter((chat: ApiChatResponse) => {
          const isValid =
            chat &&
            typeof chat.contact_name === "string" &&
            typeof chat.message_body === "string" &&
            typeof chat.message_sent_from === "string" &&
            chat.message_body !== "none"; // Extra safety check

          if (!isValid) {
            console.warn("❌ Polling: Invalid chat data:", chat);
          }

          return isValid;
        })
        .map((chat: ApiChatResponse) => ({
          name: chat.contact_name.trim() || "Unknown Contact",
          message: chat.message_body.trim() || "",
          number: chat.message_sent_from.trim(),
          sender:
            chat.message_sent_from === user.number ? "You" : chat.contact_name,
        }))
        .filter((chat) => chat.number); // Filter out chats without valid numbers

      console.log(`📊 Polling: Processed ${currentChats.length} valid chats`);

      // Compare with previous chats
      let newMessagesFound = 0;

      currentChats.forEach((currentChat) => {
        const chatKey = currentChat.number;

        if (!chatKey) {
          console.warn("❌ Polling: Invalid chat key, skipping:", currentChat);
          return;
        }

        const previousChat = previousChatsRef.current.get(chatKey);

        if (previousChat) {
          // Check if there's a new message
          const hasNewMessage =
            currentChat.message !== previousChat.lastMessage;

          if (hasNewMessage && currentChat.message) {
            console.log(`🔔 Polling: New message detected in chat ${chatKey}`);
            console.log(`   Previous: "${previousChat.lastMessage}"`);
            console.log(`   Current:  "${currentChat.message}"`);

            // Check if the new message is NOT from the current user
            const isFromCurrentUser = currentChat.sender === "You";

            if (!isFromCurrentUser) {
              console.log(
                `📢 Polling: Triggering new message callback for ${currentChat.name}`
              );
              newMessagesFound++;
              try {
                onNewMessage(currentChat);
              } catch (error) {
                console.error("❌ Error in onNewMessage callback:", error);
              }
            } else {
              console.log(`👤 Polling: Message from current user, ignoring`);
            }
          }
        } else {
          console.log(
            `📝 Polling: First time seeing chat ${chatKey}, storing reference`
          );
        }

        // Update the previous chat reference
        previousChatsRef.current.set(chatKey, {
          number: currentChat.number,
          lastMessage: currentChat.message,
          lastSender: currentChat.sender,
        });
      });

      console.log(
        `✅ Polling: Completed. Found ${newMessagesFound} new messages`
      );
      console.log(
        `💾 Polling: Tracking ${previousChatsRef.current.size} conversations`
      );
    } catch (error: any) {
      if (error.name === "AbortError") {
        console.warn("⏱️ Polling: Fetch request timed out");
      } else {
        console.error("❌ Polling: Error fetching chats:", error);
      }
    }
  }, [user?.number, onNewMessage]);

  const startPolling = useCallback(() => {
    if (!user?.number) {
      console.warn("❌ Cannot start polling without user number");
      return;
    }

    if (intervalRef.current) {
      console.log("🔄 Clearing existing polling interval");
      clearInterval(intervalRef.current);
    }

    isPollingActiveRef.current = true;
    const actualInterval = Math.max(interval, 5000);
    intervalRef.current = setInterval(fetchAndCompareChats, actualInterval);

    console.log(
      `🚀 Polling STARTED with ${actualInterval}ms interval (${
        actualInterval / 1000
      }s)`
    );
    console.log(`👤 User number: ${user.number}`);

    // Do an immediate fetch to populate initial state
    setTimeout(() => {
      if (isPollingActiveRef.current) {
        console.log("🔄 Polling: Initial fetch after start");
        fetchAndCompareChats();
      }
    }, 1000);
  }, [fetchAndCompareChats, interval, user?.number]);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    isPollingActiveRef.current = false;
    console.log("🛑 Polling STOPPED");
  }, []);

  const clearPreviousChats = useCallback(() => {
    const prevSize = previousChatsRef.current.size;
    previousChatsRef.current.clear();
    console.log(
      `🧹 Previous chats cleared (was tracking ${prevSize} conversations)`
    );
  }, []);

  // Add a debug method to check current state
  const getPollingStatus = useCallback(() => {
    return {
      isActive: isPollingActiveRef.current,
      hasInterval: intervalRef.current !== null,
      userNumber: user?.number,
      trackedConversations: previousChatsRef.current.size,
      appState: appStateRef.current,
    };
  }, [user?.number]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      const wasInBackground = appStateRef.current.match(/inactive|background/);
      const isNowActive = nextAppState === "active";
      const isNowBackground = nextAppState.match(/inactive|background/);

      console.log(
        `📱 App state changed: ${appStateRef.current} → ${nextAppState}`
      );

      if (wasInBackground && isNowActive) {
        console.log("🌅 App came to foreground, starting polling");
        startPolling();
        setTimeout(() => {
          if (isPollingActiveRef.current) {
            console.log("🔄 App foreground: Doing immediate fetch");
            fetchAndCompareChats();
          }
        }, 1000);
      } else if (isNowBackground) {
        console.log("🌙 App went to background, stopping polling");
        stopPolling();
      }

      appStateRef.current = nextAppState;
    };

    // Start polling if app is currently active and we have a user
    if (AppState.currentState === "active" && user?.number) {
      console.log("🎯 Initial setup: App is active, starting polling");
      startPolling();
    } else {
      console.log(
        `⏸️ Initial setup: Not starting polling. App state: ${
          AppState.currentState
        }, User: ${user?.number ? "exists" : "missing"}`
      );
    }

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );

    return () => {
      console.log("🧹 Cleaning up polling hook");
      stopPolling();
      subscription?.remove();
    };
  }, [startPolling, stopPolling, fetchAndCompareChats, user?.number]);

  return {
    startPolling,
    stopPolling,
    fetchAndCompareChats,
    clearPreviousChats,
    isPollingActive: () => isPollingActiveRef.current,
    getPollingStatus, // Add this for debugging
  };
};
