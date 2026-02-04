import { useEffect, useState } from 'react'

const useIsDesktop = (breakpoint = 1024) => {
  const getIsDesktop = () => (typeof window !== 'undefined' ? window.innerWidth >= breakpoint : false)
  const [isDesktop, setIsDesktop] = useState(getIsDesktop)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handleResize = () => setIsDesktop(getIsDesktop())
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [breakpoint])

  return isDesktop
}

export default useIsDesktop

