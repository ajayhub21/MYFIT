import { lazy, Suspense, useState } from 'react'
import { install, useInstall } from '../../offline/install'
import { Icon } from '../ui/Icon'
import { Menu } from '../ui/Menu'

const ProfileSheet = lazy(() => import('./SettingsSheets').then((module) => ({ default: module.ProfileSheet })))
const PreferencesSheet = lazy(() => import('./SettingsSheets').then((module) => ({ default: module.PreferencesSheet })))
const InstallSheet = lazy(() => import('./SettingsSheets').then((module) => ({ default: module.InstallSheet })))
const BackupSheet = lazy(() => import('./BackupSheet').then((module) => ({ default: module.BackupSheet })))

const sheets = { profile: ProfileSheet, settings: PreferencesSheet, backup: BackupSheet, install: InstallSheet }

/** Everything that is not needed every day: profile, settings and backup. */
export function SettingsMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState<keyof typeof sheets | null>(null)
  const Open = open && sheets[open]
  const way = useInstall()
  return (
    <>
      <Menu
        label="Settings menu"
        className={className}
        items={[
          { label: 'Profile', icon: 'user', onSelect: () => setOpen('profile') },
          { label: 'Settings', icon: 'gear', onSelect: () => setOpen('settings') },
          { label: 'Backup', icon: 'download', onSelect: () => setOpen('backup') },
          way && { label: 'Install app', icon: 'plus', onSelect: () => (way === 'ask' ? void install() : setOpen('install')) },
        ]}
      >
        <Icon name="gear" size={20} />
      </Menu>
      <Suspense>{Open && <Open onClose={() => setOpen(null)} />}</Suspense>
    </>
  )
}
