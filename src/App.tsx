export function App() {
  return (
    <main className="hello">
      <img src={`${import.meta.env.BASE_URL}flower.svg`} alt="" width="96" height="96" />
      <h1>Hello!</h1>
      <p>The garden is getting ready.</p>
    </main>
  )
}
