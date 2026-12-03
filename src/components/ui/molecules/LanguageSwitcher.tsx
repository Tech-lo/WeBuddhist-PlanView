import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/atom/select'
import { APP_LANGUAGES } from '@/i18n'
import { nativeLanguageName } from '@/i18n/language-names'
import { useLocale } from '@/i18n/use-locale'
import { contentLanguageFontClass } from './ContentLanguageSelect'

interface LanguageSwitcherProps {
  className?: string
}

/**
 * Picks the interface language from every language the platform serves.
 * Entries are labelled in their own script so the list stays readable
 * whatever language the page is currently in.
 */
const LanguageSwitcher = ({ className }: LanguageSwitcherProps) => {
  const { t } = useTranslation()
  const { current, setLocale } = useLocale()

  return (
    <Select value={current} onValueChange={setLocale}>
      <SelectTrigger
        className={className ?? 'w-fit'}
        aria-label={t('languages.uiLanguage')}
      >
        <SelectValue placeholder={t('languages.uiLanguage')} />
      </SelectTrigger>
      <SelectContent>
        {APP_LANGUAGES.map(({ code }) => (
          <SelectItem key={code} value={code}>
            <span lang={code} className={contentLanguageFontClass(code)}>
              {nativeLanguageName(code)}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default LanguageSwitcher
