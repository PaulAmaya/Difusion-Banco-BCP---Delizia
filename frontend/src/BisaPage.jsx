import { useEffect, useState } from 'react'
import { Download, KeyRound, ShieldCheck } from 'lucide-react'

export default function BisaPage({ PageTitle }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    fetch(`${import.meta.env.BASE_URL}bisa/key-info.json`).then((response) => {
      if (!response.ok) throw new Error('No se encontró la información de la llave pública.')
      return response.json()
    }).then((value) => { if (active) setInfo(value) })
      .catch(() => { if (active) setError('No se pudo cargar la información de la llave pública.') })
    return () => { active = false }
  }, [])
  return <main className="page">
    <PageTitle eyebrow="TESORERÍA / INTEGRACIONES" title="Banco BISA" description="Preparación de la integración con QUASAR." />
    <div className="alert warning">Pendiente de habilitación por Banco BISA. El envío y la consulta de lotes aún no están disponibles.</div>
    <section className="panel">
      <div className="panel-header"><h2><KeyRound size={20} /> Llaves de autenticación</h2></div>
      <div style={{ padding: 24 }}>
        <p>QUASAR utiliza un par de llaves RSA y firma RS256 para autenticar las solicitudes.</p>
        {error && <div className="alert error" role="alert">{error}</div>}
        {!info && !error && <p>Cargando información de la llave pública…</p>}
        {info && <>
          <p><strong>{info.algorithm} {info.bits} bits · {info.signature}</strong></p>
          <p>Huella SHA-256 de la llave pública (SPKI DER):</p>
          <code style={{ overflowWrap: 'anywhere' }}>{info.fingerprint}</code>
          <p><a className="button primary" href={`${import.meta.env.BASE_URL}bisa/public.pem`} download="delizia-bisa-public.pem"><Download size={18} /> Descargar llave pública para BISA</a></p>
        </>}
        <div className="security-note"><ShieldCheck size={18} /><span>La llave privada se conserva en el servidor y se utiliza para firmar. Entrega al banco únicamente la llave pública.</span></div>
      </div>
    </section>
    <section className="panel">
      <div className="panel-header"><h2>Próximo paso</h2></div>
      <div style={{ padding: 24 }}><p>Registrar la llave pública con BISA y obtener el identificador de cliente, la URL de autenticación y los datos del ambiente de pruebas. Coordinar la VPN y la semilla compartida con el banco.</p></div>
    </section>
  </main>
}
