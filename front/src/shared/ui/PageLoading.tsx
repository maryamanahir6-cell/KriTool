export default function PageLoading({ label = "Chargement de la page?" }: { label?: string }) {
  return (
    <div className="kt-page-loading" role="status">
      <span aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
