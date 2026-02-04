const FullScreenSpinner = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="text-center">
      <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      <p className="mt-4 text-gray-600">Loading...</p>
    </div>
  </div>
)

export default FullScreenSpinner


