"use client";

// Stores (factory pattern — each project gets its own instance)
export {
  createToastStore,
  type Toast,
  type ToastType,
  type ToastState,
  type ToastStoreOptions,
} from "./stores/createToastStore.js";
export { createConfirmStore, type ConfirmState } from "./stores/createConfirmStore.js";

// Hooks & browser utilities
export { useClickOutside } from "./hooks/useClickOutside.js";
export { lockBodyScroll } from "./lib/scrollLock.js";

// API Client
export { ApiClient, type ApiClientOptions, type ApiRequestOptions } from "./api/ApiClient.js";

// UI Components
export { Skeleton, type SkeletonProps } from "./ui/Skeleton.js";
export { Modal, type ModalProps } from "./ui/Modal.js";
export { Pagination, buildPageList, type PaginationProps } from "./ui/Pagination.js";
export { ToastContainer, type ToastContainerProps } from "./ui/ToastContainer.js";
export { ConfirmModal, type ConfirmModalProps } from "./ui/ConfirmModal.js";
export { LinkifiedText, type LinkifiedTextProps } from "./ui/LinkifiedText.js";
export { Checkbox, type CheckboxProps } from "./ui/Checkbox.js";
export { Select, type SelectProps } from "./ui/Select.js";
export { ToggleSwitch, type ToggleSwitchProps } from "./ui/ToggleSwitch.js";
export { LazyImage, type LazyImageProps } from "./ui/LazyImage.js";
export { ErrorBoundary, type ErrorBoundaryProps } from "./ui/ErrorBoundary.js";

// Extracted Shared UI Components
export { Button, type ButtonProps } from "./ui/Button.js";
export { Card, CardHeader, CardTitle, CardContent, CardFooter } from "./ui/Card.js";
export { Input, type InputProps } from "./ui/Input.js";
export { Textarea, type TextareaProps } from "./ui/Textarea.js";
export { Badge, type BadgeProps } from "./ui/Badge.js";
