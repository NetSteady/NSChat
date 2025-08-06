import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { StackNavigationProp } from "@react-navigation/stack";
import { useUser } from "../components/userContext";
import { Contact } from "../types/Contact";
import { FETCH_CONTACT_URL } from "@env";

// Define the navigation param list type
type RootStackParamList = {
  Messages: { conversationId: string; contactName: string };
  // Add other routes here if needed
};

// Add props for modal visibility and close handler
interface NewChatModalProps {
  visible: boolean;
  onClose: () => void;
}

const NewChatModal: React.FC<NewChatModalProps> = ({ visible, onClose }) => {
  const [selectedNumber, setSelectedNumber] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { user } = useUser();
  const navigation =
    useNavigation<StackNavigationProp<RootStackParamList, "Messages">>();

  const fetchContacts = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(FETCH_CONTACT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: user?.number,
        }),
      });

      const text = await response.text();
      let result;
      try {
        result = JSON.parse(text);
      } catch (e) {
        console.error("JSON parse error:", e, text);
        setError("Failed to parse response");
        return;
      }

      if (response.status === 200) {
        // Parse the contacts based on the API response structure
        let parsedContacts: Contact[] = [];

        if (Array.isArray(result)) {
          // If result is directly an array of contacts
          parsedContacts = result.map((contact) => ({
            name: contact.name,
            number: contact.phone, // Note: API uses 'phone', but your Contact type uses 'number'
          }));
        } else if (result.contacts && Array.isArray(result.contacts)) {
          // If result has a 'contacts' property containing the array
          parsedContacts = result.contacts.map((contact: Contact) => ({
            name: contact.name,
            number: contact.number,
          }));
        } else if (result.data && Array.isArray(result.data)) {
          // If result has a 'data' property containing the array
          parsedContacts = result.data.map((contact: Contact) => ({
            name: contact.name,
            number: contact.number,
          }));
        } else if (result.name && result.phone) {
          // If result is a single contact object
          parsedContacts = [
            {
              name: result.name,
              number: result.phone,
            },
          ];
        }

        setContacts(parsedContacts);
      } else {
        setError("Error loading contacts");
        console.log("API Error:", result);
      }
    } catch (e: any) {
      setError(e?.message ? String(e.message) : String(e));
      console.error("Fetch Error:", e);
    } finally {
      setLoading(false);
    }
  };

  // Fetch contacts when modal becomes visible
  useEffect(() => {
    if (visible && user?.number) {
      fetchContacts();
    }
  }, [visible, user?.number]);

  const renderContactItem = ({ item }: { item: Contact }) => (
    <TouchableOpacity
      style={{
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#f0f0f0",
      }}
      onPress={() => {
        onClose();
        navigation.navigate("Messages", {
          conversationId: item.number,
          contactName: item.name,
        });
      }}
    >
      <Text style={{ fontSize: 16, fontWeight: "500" }}>{item.name}</Text>
      <Text style={{ fontSize: 14, color: "#666", marginTop: 2 }}>
        {item.number}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View>
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(0,0,0,0.3)",
          }}
        >
          <View
            style={{
              backgroundColor: "#fff",
              padding: 20,
              borderRadius: 10,
              width: "80%",
              maxHeight: "70%",
            }}
          >
            <Text
              style={{ fontWeight: "bold", fontSize: 18, marginBottom: 10 }}
            >
              Start New Chat
            </Text>

            <Text style={{ marginBottom: 8 }}>Select a contact:</Text>

            {loading ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <ActivityIndicator size="small" color="#219aff" />
                <Text style={{ marginTop: 8, color: "#666" }}>
                  Loading contacts...
                </Text>
              </View>
            ) : error ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <Text style={{ color: "#dc3545", textAlign: "center" }}>
                  {error}
                </Text>
                <TouchableOpacity
                  style={{
                    backgroundColor: "#219aff",
                    padding: 8,
                    borderRadius: 6,
                    marginTop: 10,
                  }}
                  onPress={fetchContacts}
                >
                  <Text style={{ color: "#fff", fontSize: 12 }}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : contacts.length > 0 ? (
              <View
                style={{
                  maxHeight: 200,
                  borderWidth: 1,
                  borderColor: "#e0e0e0",
                  borderRadius: 8,
                  backgroundColor: "#fafafa",
                }}
              >
                <FlatList
                  data={contacts}
                  keyExtractor={(item) => item.number}
                  renderItem={renderContactItem}
                  showsVerticalScrollIndicator={true}
                />
              </View>
            ) : (
              <Text style={{ padding: 20, textAlign: "center", color: "#666" }}>
                No contacts found
              </Text>
            )}

            <Text style={{ marginVertical: 8 }}>Or enter a number:</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: "#ccc",
                borderRadius: 6,
                padding: 8,
                marginBottom: 10,
              }}
              placeholder="Enter phone number"
              value={selectedNumber}
              onChangeText={setSelectedNumber}
              keyboardType="phone-pad"
            />
            <TouchableOpacity
              style={{
                backgroundColor: "#219aff",
                padding: 10,
                borderRadius: 6,
                alignItems: "center",
              }}
              onPress={() => {
                if (selectedNumber.trim()) {
                  onClose();
                  navigation.navigate("Messages", {
                    conversationId: selectedNumber,
                    contactName: selectedNumber,
                  });
                  setSelectedNumber("");
                }
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "bold" }}>
                Start Chat
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={{ marginTop: 10, alignItems: "center" }}
            >
              <Text style={{ color: "#219aff" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default NewChatModal;
