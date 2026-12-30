import { useState } from 'react'

function ProfileImage({ remoteUrl, alt, fetchPriority }) {
  const [localFailed, setLocalFailed] = useState(false)

  function handleError() {
    if (localFailed) {
      console.error('Unable to load the remote profile image.')
    } else {
      setLocalFailed(true)
    }
  }

  return (
    <img
      src={localFailed ? remoteUrl : `${import.meta.env.BASE_URL}profile.jpg`}
      alt={alt}
      fetchPriority={fetchPriority}
      onError={handleError}
    />
  )
}

export default ProfileImage
