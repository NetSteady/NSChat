// TypeScript module declarations for importing SVG and PNG files

declare module "*.svg" {
  import * as React from "react";
  import { SvgProps } from "react-native-svg";
  const content: React.FC<SvgProps>;
  export default content;
}

declare module "*.png" {
  const value: any;
  export default value;
}

declare module "@env" {
  export const ACC_CREATE_URL: string;
  export const USER_SIGN_IN_URL: string;
  export const ACC_DELETE_URL: string;
  export const FETCH_MESSAGE_URL: string;
  export const CREATE_CONTACT_URL: string;
  export const FETCH_CONTACT_URL: string;
  export const FETCH_CHATS_URL: string;
  export const SEND_MESSAGE_URL: string;
  export const RENAME_CONTACT_URL: string;
}
