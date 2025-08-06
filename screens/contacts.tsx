import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { useUser } from "../components/userContext";
import { Contact } from "../types/Contact";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "./chats";
import { FETCH_CONTACT_URL } from "@env";
import CreateContactModal from "../components/createContactModal";
import { RENAME_CONTACT_URL } from "@env";

export default function ContactScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New state for long press actions
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const { user } = useUser();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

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
        setFilteredContacts(parsedContacts);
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

  // Handle long press on contact item
  const handleLongPress = (contact: Contact) => {
    setSelectedContact(contact);
    setShowActionModal(true);
  };

  // Handle delete contact
  const handleDeleteContact = async () => {
    if (!selectedContact) return;

    setActionLoading(true);
    try {
      // TODO: Replace with your actual DELETE API endpoint
      const response = await fetch("YOUR_DELETE_CONTACT_API_ENDPOINT", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: user?.number,
          contactNumber: selectedContact.number,
          // Add any other required fields for your API
        }),
      });

      if (response.ok) {
        // Remove contact from local state
        const updatedContacts = contacts.filter(
          (contact) => contact.number !== selectedContact.number
        );
        setContacts(updatedContacts);
        setFilteredContacts(updatedContacts);
        setShowActionModal(false);
        setSelectedContact(null);
        Alert.alert("Success", "Contact deleted successfully");
      } else {
        Alert.alert("Error", "Failed to delete contact");
      }
    } catch (error) {
      console.error("Delete contact error:", error);
      Alert.alert("Error", "Failed to delete contact");
    } finally {
      setActionLoading(false);
    }
  };

  // Handle rename contact
  const handleRenameContact = () => {
    if (!selectedContact) return;
    setNewContactName(selectedContact.name);
    setShowActionModal(false);
    setShowRenameModal(true);
  };

  // Submit rename
  const submitRename = async () => {
    if (!selectedContact || !newContactName.trim()) return;

    setActionLoading(true);
    try {
      const response = await fetch(RENAME_CONTACT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_created_by: user?.number,
          name: newContactName.trim(),
          phone: selectedContact.number,
        }),
      });

      if (response.ok) {
        // Update contact in local state
        const updatedContacts = contacts.map((contact) =>
          contact.number === selectedContact.number
            ? { ...contact, name: newContactName.trim() }
            : contact
        );
        setContacts(updatedContacts);
        setFilteredContacts(updatedContacts);
        setShowRenameModal(false);
        setSelectedContact(null);
        setNewContactName("");
        Alert.alert("Success", "Contact renamed successfully");
      } else {
        Alert.alert("Error", "Failed to rename contact");
      }
    } catch (error) {
      console.error("Rename contact error:", error);
      Alert.alert("Error", "Failed to rename contact");
    } finally {
      setActionLoading(false);
    }
  };

  // Close all modals
  const closeModals = () => {
    setShowActionModal(false);
    setShowRenameModal(false);
    setSelectedContact(null);
    setNewContactName("");
  };

  useEffect(() => {
    fetchContacts();
  }, [user]);

  useEffect(() => {
    if (search.trim() === "") {
      setFilteredContacts(contacts);
    } else {
      const filtered = contacts.filter(
        (contact) =>
          contact.name.toLowerCase().includes(search.toLowerCase()) ||
          contact.number.toLowerCase().includes(search.toLowerCase())
      );
      setFilteredContacts(filtered);
    }
  }, [search, contacts]);

  const renderContactItem = ({ item }: { item: Contact }) => (
    <TouchableOpacity
      style={styles.contactItem}
      onLongPress={() => handleLongPress(item)}
      delayLongPress={500}
    >
      <View style={styles.contactInfo}>
        <Text style={styles.contactName}>{item.name}</Text>
        <Text style={styles.contactPhone}>{item.number}</Text>
      </View>
    </TouchableOpacity>
  );

  const handleCreateContactClose = () => {
    setShowCreateModal(false);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#219aff" />
        <Text style={styles.loadingText}>Loading contacts...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setError("");
            setLoading(true);
            fetchContacts();
          }}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.navigate("Chats")}
      >
        <Text style={styles.backButtonText}>{"< Back"}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.createButton}
        onPress={() => setShowCreateModal(true)}
      >
        <Text style={styles.createButtonText}>+ Add</Text>
      </TouchableOpacity>

      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.searchBar}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or number..."
          placeholderTextColor="#888"
        />
      </View>

      <View style={styles.headerContainer}>
        <Text style={styles.headerText}>
          {filteredContacts.length} Contact
          {filteredContacts.length !== 1 ? "s" : ""}
        </Text>
      </View>

      <FlatList
        data={filteredContacts}
        keyExtractor={(item) => item.number.toString()}
        renderItem={renderContactItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No contacts found</Text>
            <Text style={styles.emptySubtext}>
              {search
                ? "Try adjusting your search"
                : "Your contacts will appear here"}
            </Text>
          </View>
        )}
      />

      <CreateContactModal
        visible={showCreateModal}
        onClose={handleCreateContactClose}
      />

      {/* Action Modal - Delete/Rename Options */}
      <Modal
        visible={showActionModal}
        transparent={true}
        animationType="fade"
        onRequestClose={closeModals}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalContainer}>
            <Text style={styles.actionModalTitle}>{selectedContact?.name}</Text>
            <Text style={styles.actionModalSubtitle}>
              {selectedContact?.number}
            </Text>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleRenameContact}
              disabled={actionLoading}
            >
              <Text style={styles.actionButtonText}>Rename</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={handleDeleteContact}
              disabled={actionLoading}
            >
              <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
                Delete
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeModals}
              disabled={actionLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            {actionLoading && (
              <ActivityIndicator
                size="small"
                color="#219aff"
                style={styles.actionLoading}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Rename Modal */}
      <Modal
        visible={showRenameModal}
        transparent={true}
        animationType="fade"
        onRequestClose={closeModals}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.renameModalContainer}>
            <Text style={styles.renameModalTitle}>Rename Contact</Text>

            <TextInput
              style={styles.renameInput}
              value={newContactName}
              onChangeText={setNewContactName}
              placeholder="Enter new name"
              placeholderTextColor="#888"
              autoFocus={true}
            />

            <View style={styles.renameButtonContainer}>
              <TouchableOpacity
                style={styles.renameButton}
                onPress={submitRename}
                disabled={actionLoading || !newContactName.trim()}
              >
                <Text style={styles.renameButtonText}>Save</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.renameCancelButton}
                onPress={closeModals}
                disabled={actionLoading}
              >
                <Text style={styles.renameCancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {actionLoading && (
              <ActivityIndicator
                size="small"
                color="#219aff"
                style={styles.actionLoading}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    paddingTop: 40,
  },
  searchBarContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
    marginTop: 64,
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
  headerContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  contactItem: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  contactPhone: {
    fontSize: 14,
    color: "#666",
    marginBottom: 2,
  },
  separator: {
    height: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  errorText: {
    fontSize: 16,
    color: "#dc3545",
    textAlign: "center",
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: "#219aff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#666",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
  },
  backButton: {
    position: "absolute",
    backgroundColor: "#219aff",
    borderRadius: 30,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    top: 48,
    left: 16,
    zIndex: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  createButton: {
    position: "absolute",
    backgroundColor: "#219aff",
    borderRadius: 30,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    top: 48,
    right: 16,
    zIndex: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  createButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  actionModalContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 24,
    width: "80%",
    maxWidth: 300,
  },
  actionModalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    textAlign: "center",
    marginBottom: 4,
  },
  actionModalSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
  },
  actionButton: {
    backgroundColor: "#219aff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
  deleteButton: {
    backgroundColor: "#dc3545",
  },
  deleteButtonText: {
    color: "#fff",
  },
  cancelButton: {
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e5e5",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
    textAlign: "center",
  },
  actionLoading: {
    marginTop: 12,
  },

  // Rename modal styles
  renameModalContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 24,
    width: "80%",
    maxWidth: 300,
  },
  renameModalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    textAlign: "center",
    marginBottom: 20,
  },
  renameInput: {
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
    marginBottom: 20,
  },
  renameButtonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  renameButton: {
    backgroundColor: "#219aff",
    padding: 12,
    borderRadius: 8,
    flex: 1,
    marginRight: 8,
  },
  renameButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
  renameCancelButton: {
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    flex: 1,
    marginLeft: 8,
  },
  renameCancelButtonText: {
    color: "#666",
    fontSize: 16,
    textAlign: "center",
  },
});
