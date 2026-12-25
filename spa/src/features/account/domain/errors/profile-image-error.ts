export interface InvalidProfileImageTypeError {
  readonly kind: "invalid_image_type"
  readonly message: string
}

export interface ProfileImageTooLargeError {
  readonly kind: "image_too_large"
  readonly message: string
}

export interface InvalidProfileImageAspectRatioError {
  readonly kind: "invalid_image_aspect_ratio"
  readonly message: string
}

export interface InvalidProfileImageDimensionsError {
  readonly kind: "invalid_image_dimensions"
  readonly message: string
}

export interface AnimatedProfileImageNotSupportedError {
  readonly kind: "animated_image_not_supported"
  readonly message: string
}

export interface ProfileImageRateLimitedError {
  readonly kind: "too_many_requests"
  readonly message: string
}

export interface UnexpectedProfileImageError {
  readonly kind: "unexpected"
  readonly message: string
}

export type UploadProfileImageError =
  | InvalidProfileImageTypeError
  | ProfileImageTooLargeError
  | InvalidProfileImageAspectRatioError
  | InvalidProfileImageDimensionsError
  | AnimatedProfileImageNotSupportedError
  | ProfileImageRateLimitedError
  | UnexpectedProfileImageError

export type RemoveProfileImageError =
  | ProfileImageRateLimitedError
  | UnexpectedProfileImageError

export function createInvalidProfileImageTypeError(
  message: string = "Please select a valid PNG, JPEG, or WebP image."
): InvalidProfileImageTypeError {
  return Object.freeze({ kind: "invalid_image_type", message })
}

export function createProfileImageTooLargeError(
  message: string = "Image size must not exceed 2 MB."
): ProfileImageTooLargeError {
  return Object.freeze({ kind: "image_too_large", message })
}

export function createInvalidProfileImageAspectRatioError(
  message: string = "Image must have a 1:1 square aspect ratio."
): InvalidProfileImageAspectRatioError {
  return Object.freeze({ kind: "invalid_image_aspect_ratio", message })
}

export function createInvalidProfileImageDimensionsError(
  message: string = "Image dimensions must not exceed 4096×4096 px."
): InvalidProfileImageDimensionsError {
  return Object.freeze({ kind: "invalid_image_dimensions", message })
}

export function createAnimatedProfileImageNotSupportedError(
  message: string = "Animated images are not supported."
): AnimatedProfileImageNotSupportedError {
  return Object.freeze({ kind: "animated_image_not_supported", message })
}

export function createProfileImageRateLimitedError(
  message: string = "Too many profile image requests. Please try again later."
): ProfileImageRateLimitedError {
  return Object.freeze({ kind: "too_many_requests", message })
}

export function createUnexpectedProfileImageError(
  message: string = "Could not update the profile image. Please try again."
): UnexpectedProfileImageError {
  return Object.freeze({ kind: "unexpected", message })
}
