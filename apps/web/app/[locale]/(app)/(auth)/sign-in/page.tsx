import type { Metadata } from 'next';
import { getMetaTranslations } from '../../../../lib/metadata';
import { AuthScreen } from '../AuthScreen';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const t = await getMetaTranslations(params);
  return { title: t('signIn') };
}

export default function SignInPage() {
  return <AuthScreen mode="signin" />;
}
