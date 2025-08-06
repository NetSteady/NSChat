import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { CREATE_CONTACT_URL } from "@env";
import { useUser } from "./userContext";

interface CreateContactModalProps {
  visible: boolean;
  onClose: () => void;
}

const CreateContactModal: React.FC<CreateContactModalProps> = ({
  visible,
  onClose,
}) => {
  const [contactname, setName] = useState("");
  const [number, setNumber] = useState("");

  const { user } = useUser();

  const handleSave = async () => {
    if (!contactname.trim() || !number.trim()) {
      Alert.alert("Error", "Please fill in both name and number");
      return;
    }

    try {
      const response = await fetch(CREATE_CONTACT_URL, {
        method: "POST",
        headers: { "Content-type": "application/json" },
        body: JSON.stringify({
          contact_created_by: user?.number,
          name: contactname.trim(),
          phone: "+1" + number.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create contact");
      }

      const text = await response.text();
      try {
        const result = text ? JSON.parse(text) : {};

        setName("");
        setNumber("");

        Alert.alert("Success", "Contact created successfully!");

        onClose();
      } catch (e) {
        console.error("Failed to parse JSON:", text, e);
        Alert.alert("Error", "Server returned invalid response");
      }
    } catch (e: any) {
      console.error("Error creating contact", e);
      Alert.alert("Error", "An unexpected error occurred, please try again");
    }
  };

  const handleCancel = () => {
    setName("");
    setNumber("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>Create New Contact</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              style={styles.input}
              value={contactname}
              onChangeText={setName}
              placeholder="Enter contact name"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              value={number}
              onChangeText={setNumber}
              placeholder="Enter phone number"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    width: "90%",
    maxWidth: 400,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#333",
  },
  inputContainer: {
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 5,
    color: "#333",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#f9f9f9",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    color: "#666",
    fontWeight: "500",
  },
  saveButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginLeft: 10,
    backgroundColor: "#007AFF",
    alignItems: "center",
  },
  saveButtonText: {
    fontSize: 16,
    color: "white",
    fontWeight: "500",
  },
});

export default CreateContactModal;
