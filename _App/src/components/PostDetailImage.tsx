'use client';

import { useEffect, useState } from 'react';
import { extractGrokPostId, isResolvedGrokVideo, resolveGrokMedia } from '@/lib/grokMedia';

const GROK_PREVIEW_IMAGE_URL = /^https:\/\/assets\.(?:grok\.com|grokusercontent\.com)\/[^?#]+\/preview_image\.jpg(?:[?#]|$)/i;

function getThumbnailUrl(url: string | null) {
  if (!url) return '/placeholder.png';
  if (url.includes('imagine-public.x.ai') && !/\.(png|jpg)$/.test(url)) {
    return url.replace(/\.mp4$/, '') + '_thumbnail.jpg';
  }
  return url;
}

interface PostDetailImageProps {
  postUrl: string;
  imageUrl: string | null;
  alt: string;
}

export default function PostDetailImage({ postUrl, imageUrl, alt }: PostDetailImageProps) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const grokPostId = imageUrl && GROK_PREVIEW_IMAGE_URL.test(imageUrl)
    ? extractGrokPostId(postUrl)
    : null;

  useEffect(() => {
    if (!grokPostId) return;

    const controller = new AbortController();
    void resolveGrokMedia(grokPostId, controller.signal).then((media) => {
      const isImage = media.mimeType?.startsWith('image/') || media.mediaType?.includes('IMAGE');
      if (!controller.signal.aborted && isImage && !isResolvedGrokVideo(media)) {
        setOriginalUrl(media.mediaUrl);
      }
    }).catch(() => {
      // The saved thumbnail also works when the resolver is unavailable.
    });

    return () => controller.abort();
  }, [grokPostId]);

  const thumbnailUrl = getThumbnailUrl(imageUrl);
  const legacyJpegUrl = imageUrl?.replace('_thumbnail.jpg', '.jpg');
  const legacyPngUrl = legacyJpegUrl?.endsWith('.jpg') && !legacyJpegUrl.includes('_thumbnail')
    ? legacyJpegUrl.replace(/\.jpg$/, '.png')
    : null;
  const candidates = grokPostId ? [originalUrl, thumbnailUrl] : [legacyJpegUrl, legacyPngUrl, thumbnailUrl];
  const src = candidates.find((url): url is string => Boolean(url && !failedUrls.includes(url)));

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className="w-full h-full object-contain max-h-[42vh] lg:max-h-[94vh]"
      onError={() => {
        if (src) setFailedUrls((urls) => urls.includes(src) ? urls : [...urls, src]);
      }}
    />
  );
}
