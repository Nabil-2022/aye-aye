export type ShareRequest = {
  title: string;
  text: string;
  url: string;
  file?: File;
};

export type ShareFallbackLink = {
  label: "WhatsApp" | "Telegram";
  href: string;
};

export type ShareFallbackState = {
  kind: "fallback";
  copyText: string;
  copied: boolean;
  links: ShareFallbackLink[];
};

export type ShareCompletedState = {
  kind: "shared";
  method: "native" | "clipboard";
};

export type ShareResult = ShareCompletedState | ShareFallbackState;

export type ShareEnvironment = {
  navigatorRef: Navigator;
  logger?: Pick<Console, "error">;
};

export const createShareFallbackState = (request: ShareRequest): ShareFallbackState => {
  const copyText = `${request.text} ${request.url}`.trim();
  const encoded = encodeURIComponent(copyText);

  return {
    kind: "fallback",
    copyText,
    copied: false,
    links: [
      {
        label: "WhatsApp",
        href: `https://wa.me/?text=${encoded}`
      },
      {
        label: "Telegram",
        href: `https://t.me/share/url?url=${encodeURIComponent(request.url)}&text=${encodeURIComponent(request.text)}`
      }
    ]
  };
};

export const canUseNativeShare = (navigatorRef: Navigator, request: ShareRequest): boolean => {
  if (typeof navigatorRef.share !== "function") {
    return false;
  }

  if (request.file === undefined || typeof navigatorRef.canShare !== "function") {
    return true;
  }

  return navigatorRef.canShare({ files: [request.file] });
};

export const shareOrFallback = async (
  request: ShareRequest,
  { navigatorRef, logger = console }: ShareEnvironment
): Promise<ShareResult> => {
  const supportsNativeShare = canUseNativeShare(navigatorRef, request);
  if (supportsNativeShare) {
    try {
      const shareData: ShareData = {
        title: request.title,
        text: request.text,
        url: request.url
      };
      if (request.file !== undefined) {
        shareData.files = [request.file];
      }

      await navigatorRef.share(shareData);
      return { kind: "shared", method: "native" };
    } catch (error) {
      logger.error("Native share failed; showing fallback.", error);
    }
  }

  try {
    const fallback = createShareFallbackState(request);
    if (navigatorRef.clipboard !== undefined) {
      await navigatorRef.clipboard.writeText(fallback.copyText);
      return {
        ...fallback,
        copied: true
      };
    }

    return fallback;
  } catch (error) {
    logger.error("Copy-link fallback failed; showing manual share links.", error);
    return createShareFallbackState(request);
  }
};
